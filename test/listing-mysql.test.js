import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { app } from '../src/app.js';
import { getPool } from '../src/db/pool.js';

test('isolated MySQL REST lifecycle, owner restrictions and photo uploads', { skip: !process.env.TEST_DB_NAME }, async () => {
  assert.match(process.env.TEST_DB_NAME, /^balay_test_[a-f0-9]+$/);
  assert.equal(process.env.DB_NAME, process.env.TEST_DB_NAME);
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  async function call(path, method = 'GET', body, token) {
    const response = await fetch(base + path, { method, headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}) }, body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined });
    return { status: response.status, data: response.status === 204 ? null : await response.json() };
  }
  const listing = { title: 'Isolated integration test', description: 'Test only', address: 'Test lane', barangay: 'Test barangay', city: 'Test city', monthly_rent: '2500.50', room_type: 'Private room', available_spaces: 1, is_available: true, latitude: 16.02, longitude: 120.23, amenities: ['Wi-Fi'], images: [] };
  try {
    const login = await call('/api/auth/login', 'POST', { email: 'landlord@balay.test', password: 'landlord123', role: 'landlord' });
    const token = login.data.token;
    const second = await call('/api/auth/register', 'POST', { name: 'Other Test Owner', email: `${randomUUID()}@example.test`, password: 'test-password-123', role: 'landlord' });
    assert.equal(second.status, 201);
    const otherToken = second.data.token;
    assert.equal((await call('/api/listings', 'POST', listing)).status, 401);
    assert.equal((await call('/api/listings', 'POST', { ...listing, monthly_rent: -1 }, token)).status, 400);
    const created = await call('/api/listings', 'POST', listing, token);
    assert.equal(created.status, 201, JSON.stringify(created.data));
    const id = created.data.data.id;
    assert.equal((await call(`/api/listings/${id}`)).data.data.monthly_rent, '2500.50');
    assert.equal((await call(`/api/listings/${id}`, 'PUT', listing, otherToken)).status, 403);
    assert.equal((await call(`/api/listings/${id}`, 'DELETE', undefined, otherToken)).status, 403);
    const photo = await sharp({ create: { width: 32, height: 32, channels: 3, background: '#244b3d' } }).png().toBuffer();
    const upload = new FormData(); upload.append('image', new Blob([photo], { type: 'image/png' }), 'room.png');
    const uploaded = await call('/api/listing-images', 'POST', upload, token);
    assert.equal(uploaded.status, 201, JSON.stringify(uploaded));
    const image = await fetch(base + uploaded.data.data.url);
    assert.equal(image.status, 200); assert.match(image.headers.get('content-type'), /image\/jpeg/);
    await image.arrayBuffer();
    assert.equal((await call('/api/listings', 'POST', { ...listing, images: [uploaded.data.data.url] }, otherToken)).status, 403);
    const invalidUpload = new FormData(); invalidUpload.append('image', new Blob(['<svg></svg>'], { type: 'image/jpeg' }), 'fake.jpg');
    assert.equal((await call('/api/listing-images', 'POST', invalidUpload, token)).status, 400);
    const updated = await call(`/api/listings/${id}`, 'PUT', { ...listing, title: 'Updated title', images: [uploaded.data.data.url] }, token);
    assert.equal(updated.status, 200);
    assert.deepEqual(updated.data.data.images, [uploaded.data.data.url]);
    assert.equal((await call('/api/listings/mine', 'GET', undefined, otherToken)).data.data.length, 0);
    assert.equal((await call(`/api/listings/${id}`, 'DELETE', undefined, token)).status, 204);
    assert.equal((await call(`/api/listings/${id}`)).status, 404);
    const [rows] = await getPool().execute('SELECT archived_at FROM listings WHERE id = ?', [id]);
    assert.ok(rows[0].archived_at, 'Archiving preserves the database row');
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await getPool().end();
  }
});
