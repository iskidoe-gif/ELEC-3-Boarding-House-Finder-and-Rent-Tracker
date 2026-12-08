import { pathToFileURL } from 'node:url';
import { getPool } from './pool.js';
import { createListingRepository } from '../models/listings.js';
import { validateListing, ROOM_TYPES } from '../utils/listing-validation.js';
import { users } from '../data/users.js';

export async function seedListings(pool = getPool()) {
  const user = users.find((entry) => entry.role === 'landlord');
  if (!user) throw new Error('No existing landlord demo identity is available.');
  const repository = createListingRepository(() => pool);
  const owner = await repository.actor(user);
  const [existing] = await pool.execute('SELECT title FROM listings WHERE landlord_id = ? AND is_demo = 1', [owner]);
  const titles = new Set(existing.map((row) => row.title));
  const names = ['Acacia', 'Amihan', 'Bamboo', 'Dapithapon', 'Evergreen', 'Fern', 'Garden', 'Hibiscus', 'Ipil', 'Jasmine', 'Kalachuchi', 'Luntian', 'Mabini', 'Narra', 'Orchid', 'Pahinga', 'Quiet Corner', 'Sampaguita', 'Talisay', 'Yakal'];
  const pictures = ['private-room', 'shared-room', 'studio-room', 'bedspace'];
  let created = 0;
  for (const [index, name] of names.entries()) {
    const title = `Demo — ${name} Student Home`;
    if (titles.has(title)) continue;
    const listing = validateListing({ title, description: 'Fictional sample listing for testing Balay. This is not a real property or rental offer. Address and map position are demonstration data.', address: `Sample Lane ${index + 1} (fictional address)`, barangay: 'Sample barangay', city: 'Lingayen, Pangasinan', monthly_rent: String(1800 + index * 150), room_type: ROOM_TYPES[index % 4], available_spaces: index % 5 === 0 ? 0 : 1 + index % 4, is_available: index % 5 !== 0, amenities: ['Water supply', 'Electric fan', ...(index % 2 ? ['Wi-Fi', 'Study area'] : ['Kitchen'])], images: [`/assets/balay-${pictures[index % 4]}.jpg`], latitude: 16.02 + index * 0.0001, longitude: 120.23 + index * 0.0001 });
    const result = await repository.save(null, listing, user);
    await pool.execute('UPDATE listings SET is_demo = 1 WHERE id = ? AND landlord_id = ?', [result.id, owner]);
    created++;
  }
  console.log(`${created} fictional demo listings added; existing rows preserved.`);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { await seedListings(); } finally { await getPool().end(); }
}
