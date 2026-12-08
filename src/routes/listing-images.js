import { Router } from 'express';
import multer from 'multer';
import { randomUUID } from 'node:crypto';
import { getPool } from '../db/pool.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { createListingRepository } from '../models/listings.js';
import { prepareImage } from '../services/listing-images.js';
import { invalid } from '../utils/listing-validation.js';
const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 0, parts: 1 } });
router.post('/', requireAuth, requireRole('landlord'), upload.single('image'), async (req, res) => {
  if (!req.file) throw invalid('Choose a property photo.');
  const owner = await createListingRepository().actor(req.user);
  const [counts] = await getPool().execute('SELECT COUNT(*) AS total FROM listing_images WHERE landlord_id = ?', [owner]);
  if (Number(counts[0].total) >= 100) throw invalid('Your upload limit of 100 photos has been reached.', 409);
  const data = await prepareImage(req.file.buffer);
  const id = randomUUID();
  await getPool().execute('INSERT INTO listing_images (id, landlord_id, image_data) VALUES (?, ?, ?)', [id, owner, data]);
  res.status(201).json({ data: { url: `/api/listing-images/${id}` } });
});
router.get('/:id', async (req, res) => {
  if (!/^[0-9a-f-]{36}$/.test(req.params.id)) throw invalid('Image not found.', 404);
  const [rows] = await getPool().execute('SELECT image_data FROM listing_images WHERE id = ?', [req.params.id]);
  if (!rows.length) throw invalid('Image not found.', 404);
  res.set({ 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=86400' }).send(rows[0].image_data);
});
export default router;
