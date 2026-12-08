import { getPool } from '../db/pool.js';
import { invalid } from '../utils/listing-validation.js';
import { users as authUsers } from '../data/users.js';

function decode(row) {
  if (!row) return null;
  return { ...row, is_available: Boolean(row.is_available), amenities: typeof row.amenities === 'string' ? JSON.parse(row.amenities) : row.amenities, images: (typeof row.images === 'string' ? JSON.parse(row.images) : row.images) || [], latitude: row.latitude === null ? null : Number(row.latitude), longitude: row.longitude === null ? null : Number(row.longitude) };
}
export function createListingRepository(database = getPool) {
  async function actor(user) {
    // The auth module currently stores users in memory. Bind by email AND role,
    // never assume its numeric IDs refer to the same database account.
    let [rows] = await database().execute('SELECT id FROM users WHERE email = ? AND role = ?', [user.email, 'landlord']);
    if (!rows.length) {
      // Bridge the collaborator's authenticated in-memory identity into the shared
      // users FK. No new login, registration, password or session logic here.
      const identity = authUsers.find((entry) => entry.email === user.email && entry.id === user.id && entry.role === 'landlord');
      if (!identity) throw invalid('Your landlord account is not linked to the database.', 403);
      await database().execute('INSERT IGNORE INTO users (full_name, email, password_hash, role) VALUES (?, ?, ?, ?)', [identity.name, identity.email, identity.passwordHash, 'landlord']);
      [rows] = await database().execute('SELECT id FROM users WHERE email = ? AND role = ?', [user.email, 'landlord']);
      if (!rows.length) throw invalid('This email is linked to a different database role. Contact the account administrator.', 409);
    }
    return rows[0].id;
  }
  return {
    actor,
    async list(user) {
      const owner = user ? await actor(user) : null;
      const [rows] = await database().execute(`SELECT * FROM listings WHERE archived_at IS NULL${owner ? ' AND landlord_id = ?' : ''} ORDER BY created_at DESC, id DESC LIMIT 100`, owner ? [owner] : []);
      return rows.map(decode);
    },
    async get(id) {
      const [rows] = await database().execute('SELECT * FROM listings WHERE id = ? AND archived_at IS NULL', [id]);
      return decode(rows[0]);
    },
    async save(id, data, user) {
      const owner = await actor(user);
      for (const path of data.images.filter((path) => path.startsWith('/api/listing-images/'))) {
        const [images] = await database().execute('SELECT id FROM listing_images WHERE id = ? AND landlord_id = ?', [path.split('/').pop(), owner]);
        if (!images.length) throw invalid('You may only attach your own uploaded photos.', 403);
      }
      const values = { ...data, amenities: JSON.stringify(data.amenities), images: JSON.stringify(data.images) };
      const keys = Object.keys(values);
      if (!id) {
        const [result] = await database().execute(`INSERT INTO listings (landlord_id, ${keys.join(', ')}) VALUES (?, ${keys.map(() => '?').join(', ')})`, [owner, ...Object.values(values)]);
        return this.get(String(result.insertId));
      }
      const existing = await this.get(id);
      if (!existing) throw invalid('Listing not found.', 404);
      if (String(existing.landlord_id) !== String(owner)) throw invalid('You can only change your own listings.', 403);
      const [result] = await database().execute(`UPDATE listings SET ${keys.map((key) => `${key} = ?`).join(', ')} WHERE id = ? AND landlord_id = ? AND archived_at IS NULL`, [...Object.values(values), id, owner]);
      if (!result.affectedRows) throw invalid('Listing not found.', 404);
      return this.get(id);
    },
    async archive(id, user) {
      const owner = await actor(user);
      const existing = await this.get(id);
      if (!existing) throw invalid('Listing not found.', 404);
      if (String(existing.landlord_id) !== String(owner)) throw invalid('You can only archive your own listings.', 403);
      await database().execute('UPDATE listings SET archived_at = CURRENT_TIMESTAMP, is_available = 0 WHERE id = ? AND landlord_id = ?', [id, owner]);
    },
  };
}
