import { Router } from 'express';
import { createLocationService } from '../services/locations.js';
import { listingId, invalid } from '../utils/listing-validation.js';
import { createListingRepository } from '../models/listings.js';
const router = Router();
const service = createLocationService();
const repository = createListingRepository();
const limits = new Map();
router.use((req, res, next) => {
  const now = Date.now();
  const entry = limits.get(req.ip);
  if (entry && entry.expires > now && entry.count >= 20) return res.status(429).json({ error: 'Too many location requests. Wait a minute and try again.' });
  if (!entry || entry.expires <= now) limits.set(req.ip, { count: 1, expires: now + 60000 });
  else entry.count++;
  if (limits.size > 1000) for (const [key, value] of limits) if (value.expires <= now) limits.delete(key);
  next();
});
router.get('/places', async (req, res) => res.json({ data: await service.find(req.query.q) }));
router.get('/distance/:id', async (req, res) => {
  if (typeof req.query.latitude !== 'string' || typeof req.query.longitude !== 'string' || !req.query.latitude.trim() || !req.query.longitude.trim()) throw invalid('Choose a school location first.');
  const property = await repository.get(listingId(req.params.id));
  if (!property) throw invalid('Listing not found.', 404);
  if (property.latitude === null || property.longitude === null) throw invalid('This property does not have a confirmed map location.');
  const result = await service.route([property.latitude, property.longitude], [Number(req.query.latitude), Number(req.query.longitude)]);
  res.json({ data: result });
});
export default router;
