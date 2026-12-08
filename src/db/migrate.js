import { readFile } from 'node:fs/promises';
import { getPool } from './pool.js';

export async function migrate(pool = getPool()) {
  const [columns] = await pool.query('SHOW COLUMNS FROM listings');
  const existing = new Set(columns.map((column) => column.Field));
  const additions = {
    barangay: 'VARCHAR(150) NULL', room_type: 'VARCHAR(30) NULL',
    available_spaces: 'INT UNSIGNED NOT NULL DEFAULT 0', latitude: 'DECIMAL(10,7) NULL', longitude: 'DECIMAL(10,7) NULL',
    images: 'JSON NULL', archived_at: 'TIMESTAMP NULL',
    updated_at: 'TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP', is_demo: 'BOOLEAN NOT NULL DEFAULT FALSE',
  };
  for (const [name, definition] of Object.entries(additions)) {
    if (!existing.has(name)) await pool.query(`ALTER TABLE listings ADD COLUMN ${name} ${definition}`);
  }
  const [constraints] = await pool.query("SELECT CONSTRAINT_NAME FROM information_schema.TABLE_CONSTRAINTS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'listings'");
  const names = new Set(constraints.map((row) => row.CONSTRAINT_NAME));
  for (const [name, condition] of Object.entries({ listings_latitude_valid: 'latitude BETWEEN -90 AND 90', listings_longitude_valid: 'longitude BETWEEN -180 AND 180', listings_images_array: "images IS NULL OR JSON_TYPE(images) = 'ARRAY'" })) {
    if (!names.has(name)) await pool.query(`ALTER TABLE listings ADD CONSTRAINT ${name} CHECK (${condition})`);
  }
  const imageSql = (await readFile(new URL('./migrations/002-listing-images.sql', import.meta.url), 'utf8')).split(';')[0];
  await pool.query(imageSql);
  console.log('Listing schema is up to date. Existing rows were preserved.');
}
if (process.argv[1] && import.meta.url === (await import('node:url')).pathToFileURL(process.argv[1]).href) {
  try { await migrate(); } finally { await getPool().end(); }
}
