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
