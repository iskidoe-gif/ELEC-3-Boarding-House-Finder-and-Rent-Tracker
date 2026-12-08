import sharp from 'sharp';
import { invalid } from '../utils/listing-validation.js';

export async function prepareImage(buffer) {
  if (!Buffer.isBuffer(buffer) || !buffer.length || buffer.length > 5 * 1024 * 1024) throw invalid('Choose an image up to 5 MB.');
  try {
    const image = sharp(buffer, { limitInputPixels: 24000000, failOn: 'warning' });
    const metadata = await image.metadata();
    if (!['jpeg', 'png', 'webp'].includes(metadata.format) || (metadata.pages || 1) > 1) throw new Error('Unsupported format');
    return await image.rotate().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 82 }).toBuffer();
  } catch { throw invalid('Use a valid, non-animated JPEG, PNG or WebP image under 24 megapixels.'); }
}
