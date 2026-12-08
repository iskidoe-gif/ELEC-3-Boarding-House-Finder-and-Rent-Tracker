import { test } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { prepareImage } from '../src/services/listing-images.js';

test('image processing accepts JPEG, PNG and WebP and emits a resized JPEG without metadata', async () => {
  for (const format of ['jpeg', 'png', 'webp']) {
    const buffer = await sharp({ create: { width: 1800, height: 800, channels: 3, background: '#244b3d' } }).toFormat(format).toBuffer();
    const metadata = await sharp(await prepareImage(buffer)).metadata();
    assert.equal(metadata.format, 'jpeg'); assert.equal(metadata.width, 1600); assert.equal(metadata.exif, undefined);
  }
});
test('image processing rejects malformed, oversized and SVG input', async () => {
  for (const buffer of [Buffer.from('not an image'), Buffer.alloc(0), Buffer.alloc(5 * 1024 * 1024 + 1), Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"><rect width="20" height="20"/></svg>')]) await assert.rejects(prepareImage(buffer), { status: 400 });
});
