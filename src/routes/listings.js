import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { createListingRepository } from '../models/listings.js';
import { AMENITIES, ROOM_TYPES, listingId, validateListing, invalid } from '../utils/listing-validation.js';

export function createListingRouter(repository = createListingRepository()) {
  const router = Router();
  router.get('/options', (_req, res) => res.json({ amenities: AMENITIES, room_types: ROOM_TYPES, images: ['welcome-room', 'private-room', 'shared-room', 'studio-room', 'bedspace'].map((name) => `/assets/balay-${name}.jpg`) }));
  router.get('/mine', requireAuth, requireRole('landlord'), async (req, res) => res.json({ data: await repository.list(req.user) }));
  router.get('/', async (_req, res) => res.json({ data: await repository.list() }));
  router.get('/:id', async (req, res) => {
    const listing = await repository.get(listingId(req.params.id));
    if (!listing) throw invalid('Listing not found.', 404);
    res.json({ data: listing });
  });
  router.post('/', requireAuth, requireRole('landlord'), async (req, res) => res.status(201).json({ data: await repository.save(null, validateListing(req.body), req.user) }));
  router.put('/:id', requireAuth, requireRole('landlord'), async (req, res) => res.json({ data: await repository.save(listingId(req.params.id), validateListing(req.body), req.user) }));
  router.delete('/:id', requireAuth, requireRole('landlord'), async (req, res) => {
    await repository.archive(listingId(req.params.id), req.user);
    res.status(204).end();
  });
  return router;
}
