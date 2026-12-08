import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';

async function withServer(callback) {
  const server = createApp().listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const port = server.address().port;

  try {
    await callback(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise((resolve, reject) =>
      server.close((error) => error ? reject(error) : resolve())
    );
  }
}

describe('role-based login', () => {
  test('registers a landlord, starts a session, and rejects duplicate email', async () => {
    await withServer(async (baseUrl) => {
      const request = () => fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Taylor Landlord',
          email: 'new-landlord@balay.test',
          password: 'securepass123',
          role: 'landlord'
        })
      });

      const response = await request();
      assert.equal(response.status, 201);
      const body = await response.json();
      assert.equal(body.user.role, 'landlord');
      assert.equal(body.user.email, 'new-landlord@balay.test');
      assert.ok(body.token);
      assert.equal('passwordHash' in body.user, false);

      const duplicateResponse = await request();
      assert.equal(duplicateResponse.status, 409);

      const dashboardResponse = await fetch(`${baseUrl}/api/dashboard/landlord`, {
        headers: { Authorization: `Bearer ${body.token}` }
      });
      assert.equal(dashboardResponse.status, 200);
    });
  });

  test('rejects invalid registration data', async () => {
    await withServer(async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'A',
          email: 'not-an-email',
          password: 'short',
          role: 'admin'
        })
      });

      assert.equal(response.status, 400);
      const body = await response.json();
      assert.match(body.error, /valid role/i);
    });
  });

  test('logs in a tenant and returns a session token', async () => {
    await withServer(async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'tenant@balay.test',
          password: 'tenant123',
          role: 'tenant'
        })
      });

      assert.equal(response.status, 200);
      const body = await response.json();
      assert.equal(body.user.role, 'tenant');
      assert.ok(body.token);

      const accountResponse = await fetch(`${baseUrl}/api/auth/me`, {
        headers: { Authorization: `Bearer ${body.token}` }
      });
      assert.equal(accountResponse.status, 200);
      assert.equal((await accountResponse.json()).name, body.user.name);
    });
  });

  test('requires a valid session to read the student account data', async () => {
    await withServer(async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/auth/me`);
      assert.equal(response.status, 401);
    });
  });

  test('revokes a student session when logging out', async () => {
    await withServer(async (baseUrl) => {
      const loginResponse = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'tenant@balay.test',
          password: 'tenant123',
          role: 'tenant'
        })
      });
      const { token } = await loginResponse.json();

      const logoutResponse = await fetch(`${baseUrl}/api/auth/logout`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
      assert.equal(logoutResponse.status, 204);

      const accountResponse = await fetch(`${baseUrl}/api/auth/me`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      assert.equal(accountResponse.status, 401);
    });
  });

  test('rejects invalid credentials', async () => {
    await withServer(async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'tenant@balay.test',
          password: 'wrong-password',
          role: 'tenant'
        })
      });

      assert.equal(response.status, 401);
      const body = await response.json();
      assert.match(body.error, /incorrect/i);
    });
  });

  test('validates required login fields', async () => {
    await withServer(async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'tenant@balay.test' })
      });

      assert.equal(response.status, 400);
    });
  });

  test('prevents a tenant from opening the landlord dashboard', async () => {
    await withServer(async (baseUrl) => {
      const loginResponse = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'tenant@balay.test',
          password: 'tenant123',
          role: 'tenant'
        })
      });
      const login = await loginResponse.json();

      const dashboardResponse = await fetch(`${baseUrl}/api/dashboard/landlord`, {
        headers: { Authorization: `Bearer ${login.token}` }
      });

      assert.equal(dashboardResponse.status, 403);
    });
  });

  test('logs in a landlord and protects the tenant dashboard', async () => {
    await withServer(async (baseUrl) => {
      const loginResponse = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'landlord@balay.test',
          password: 'landlord123',
          role: 'landlord'
        })
      });

      assert.equal(loginResponse.status, 200);
      const login = await loginResponse.json();

      const tenantResponse = await fetch(`${baseUrl}/api/dashboard/tenant`, {
        headers: { Authorization: `Bearer ${login.token}` }
      });
      assert.equal(tenantResponse.status, 403);

      const landlordResponse = await fetch(`${baseUrl}/api/dashboard/landlord`, {
        headers: { Authorization: `Bearer ${login.token}` }
      });
      assert.equal(landlordResponse.status, 200);
      const dashboard = await landlordResponse.json();
      assert.equal(dashboard.user.role, 'landlord');
    });
  });
});
