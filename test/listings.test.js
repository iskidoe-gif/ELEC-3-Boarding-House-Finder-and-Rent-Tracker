import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { createListingRouter } from '../src/routes/listings.js';
import { createListingRepository } from '../src/models/listings.js';
import { validateListing, listingId } from '../src/utils/listing-validation.js';
import { createLocationService } from '../src/services/locations.js';
import { authenticate } from '../src/services/auth.js';

const valid = () => ({ title: 'Sample home', description: 'A fictional test room', address: 'Test street', barangay: 'Test barangay', city: 'Test city', monthly_rent: '1500.50', room_type: 'Private room', available_spaces: 1, is_available: true, amenities: ['Wi-Fi'], images: ['/assets/balay-private-room.jpg'], latitude: 16, longitude: 120 });
describe('Listing validation', () => {
  test('normalizes valid content, currency and duplicate amenities', () => {
    const result = validateListing({ ...valid(), title: ' Sample ', amenities: ['Wi-Fi', 'Wi-Fi'] });
    assert.equal(result.title, 'Sample'); assert.equal(result.monthly_rent, '1500.50'); assert.deepEqual(result.amenities, ['Wi-Fi']);
  });
  test('accepts boundaries and unavailable zero-space rooms', () => {
    assert.equal(validateListing({ ...valid(), monthly_rent: '.01'.replace('.', '0.'), latitude: -90, longitude: 180, available_spaces: 0, is_available: false }).available_spaces, 0);
    assert.equal(validateListing({ ...valid(), monthly_rent: '99999999.99', available_spaces: 10000 }).monthly_rent, '99999999.99');
  });
  test('rejects invalid prices, required fields, coordinates, counts and images', () => {
    for (const change of [{ monthly_rent: 0 }, { monthly_rent: -1 }, { monthly_rent: '1.001' }, { monthly_rent: '1e3' }, { title: '' }, { city: null }, { barangay: '' }, { latitude: 91 }, { longitude: -181 }, { latitude: NaN }, { available_spaces: -1 }, { available_spaces: 1.1 }, { available_spaces: 0 }, { is_available: 'true' }, { room_type: 'Castle' }, { amenities: ['Unknown'] }, { images: ['https://example.com/evil.svg'] }, { images: ['/assets/../../.env'] }]) assert.throws(() => validateListing({ ...valid(), ...change }));
    assert.throws(() => listingId('1 OR 1=1')); assert.throws(() => listingId('0'));
  });
});

describe('Listing REST endpoints with real auth middleware', () => {
  let server, base;
  const records = new Map();
  const owner = { id: 7, email: 'owner@example.test', role: 'landlord' };
  const token = authenticate('landlord@balay.test', 'landlord123', 'landlord').token;
  const tenant = authenticate('tenant@balay.test', 'tenant123', 'tenant').token;
  const repository = {
    async list() { return [...records.values()]; },
    async get(id) { return records.get(id); },
    async save(id, body) { if (id && !records.has(id)) throw Object.assign(new Error('Listing not found.'), { status: 404 }); const value = { ...body, id: id || '1' }; records.set(value.id, value); return value; },
    async archive(id) { if (!records.delete(id)) throw Object.assign(new Error('Listing not found.'), { status: 404 }); },
  };
  before(async () => {
    const app = express(); app.use(express.json()); app.use('/api/listings', createListingRouter(repository)); app.use((error, _req, res, _next) => res.status(error.status || 500).json({ error: error.message }));
    server = app.listen(0, '127.0.0.1'); await new Promise((resolve) => server.once('listening', resolve)); base = `http://127.0.0.1:${server.address().port}/api/listings`;
  });
  after(() => new Promise((resolve) => server.close(resolve)));
  const call = (path = '', method = 'GET', body, auth = token) => fetch(base + path, { method, headers: { ...(auth ? { Authorization: `Bearer ${auth}` } : {}), 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  test('create, retrieve, update, archive and not-found flow', async () => {
    assert.equal((await call('', 'POST', valid())).status, 201);
    assert.equal((await (await call('/1')).json()).data.title, 'Sample home');
    assert.equal((await call('/1', 'PUT', { ...valid(), title: 'Changed' })).status, 200);
    assert.equal((await (await call('/mine')).json()).data[0].title, 'Changed');
    assert.equal((await call('/1', 'DELETE')).status, 204);
    assert.equal((await call('/1')).status, 404);
    assert.equal((await call('/1', 'PUT', valid())).status, 404);
    assert.equal((await call('/1', 'DELETE')).status, 404);
  });
  test('requires landlord auth and validates data before persistence', async () => {
    assert.equal((await call('', 'POST', valid(), null)).status, 401);
    assert.equal((await call('', 'POST', valid(), tenant)).status, 403);
    assert.equal((await call('', 'POST', { ...valid(), monthly_rent: -1 })).status, 400);
    assert.equal((await call('/bad')).status, 400);
    assert.equal((await call('/mine', 'GET', undefined, null)).status, 401);
  });
  test('repository refuses a different owner and unmatched auth account', async () => {
    const db = { async execute(sql) { return sql.includes('SELECT id FROM users') ? [[{ id: 999 }]] : [[{ id: '5', landlord_id: '123', images: [], amenities: [], is_available: 1, latitude: 16, longitude: 120 }]]; } };
    const repo = createListingRepository(() => db);
    await assert.rejects(repo.save('5', valid(), owner), { status: 403 });
    await assert.rejects(repo.archive('5', owner), { status: 403 });
    const empty = createListingRepository(() => ({ async execute() { return [[]]; } }));
    await assert.rejects(empty.save(null, valid(), owner), { status: 403 });
  });
});

describe('Location service with mocked external requests', () => {
  test('maps geocoding results and caches repeated queries', async () => {
    let calls = 0;
    const service = createLocationService(async () => { calls++; return { ok: true, json: async () => [{ place_id: 1, display_name: 'Test School', lat: '16', lon: '120' }] }; });
    assert.equal((await service.find('Test School'))[0].name, 'Test School');
    await service.find('Test School'); assert.equal(calls, 1);
  });
  test('returns driving distance, including a valid zero distance', async () => {
    const service = createLocationService(async () => ({ ok: true, json: async () => ({ code: 'Ok', routes: [{ distance: 0, duration: 0 }] }) }));
    assert.deepEqual(await service.route([16, 120], [16, 120]), { distance_meters: 0, duration_seconds: 0, profile: 'driving' });
  });
  test('deduplicates concurrent lookups and rejects unsuccessful route responses', async () => {
    let calls = 0;
    const service = createLocationService(async () => { calls++; return { ok: true, json: async () => [] }; });
    await Promise.all([service.find('Shared query'), service.find('Shared query')]);
    assert.equal(calls, 1);
    const unavailable = createLocationService(async () => ({ ok: true, json: async () => ({ code: 'NoRoute', routes: [] }) }));
    await assert.rejects(unavailable.route([16, 120], [17, 121]), { status: 502 });
  });
  test('handles HTTP failures, timeouts, invalid JSON structures and invalid coordinates', async () => {
    for (const request of [async () => ({ ok: false }), async () => { throw new DOMException('Timeout', 'TimeoutError'); }, async () => ({ ok: true, json: async () => ({}) }), async () => ({ ok: true, json: async () => { throw new Error('Invalid JSON'); } })]) {
      const service = createLocationService(request);
      await assert.rejects(service.find('Test School'), { status: 502 });
      await assert.rejects(service.route([16, 120], [17, 121]), { status: 502 });
    }
    await assert.rejects(createLocationService().route([91, 120], [16, 120]), { status: 400 });
    await assert.rejects(createLocationService().find('x'), { status: 400 });
  });
});
