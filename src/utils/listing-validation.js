export const AMENITIES = ['Wi-Fi', 'Electricity', 'Water supply', 'Private bathroom', 'Shared bathroom', 'Kitchen', 'Laundry area', 'Study area', 'Parking', 'Air conditioning', 'Electric fan', 'Furnished room', 'CCTV', 'Cooking allowed'];
export const ROOM_TYPES = ['Private room', 'Shared room', 'Studio unit', 'Bedspace'];
export function invalid(message, status = 400) { return Object.assign(new Error(message), { status }); }
export function listingId(value) {
  if (!/^[1-9]\d{0,14}$/.test(String(value))) throw invalid('Invalid listing ID.');
  return String(value);
}
export function validateListing(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw invalid('Enter listing information.');
  const result = {};
  for (const [field, limit] of Object.entries({ title: 255, description: 5000, address: 500, barangay: 150, city: 150 })) {
    if (typeof body[field] !== 'string' || !body[field].trim() || body[field].trim().length > limit) throw invalid(`${field} is required and must be at most ${limit} characters.`);
    result[field] = body[field].trim();
  }
  if (!['number', 'string'].includes(typeof body.monthly_rent)) throw invalid('Enter a valid monthly rent.');
  const rent = String(body.monthly_rent ?? '');
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(rent) || Number(rent) <= 0) throw invalid('Monthly rent must be greater than zero, with at most two decimal places.');
  result.monthly_rent = Number(rent).toFixed(2);
  if (!ROOM_TYPES.includes(body.room_type)) throw invalid('Choose a valid room type.');
  result.room_type = body.room_type;
  if (!Number.isInteger(body.available_spaces) || body.available_spaces < 0 || body.available_spaces > 10000) throw invalid('Available spaces must be a whole number from 0 to 10000.');
  result.available_spaces = body.available_spaces;
  if (typeof body.is_available !== 'boolean') throw invalid('Availability must be true or false.');
  if (body.is_available && !body.available_spaces) throw invalid('An available listing must have at least one space.');
  result.is_available = body.is_available;
  if (!Array.isArray(body.amenities) || body.amenities.length > AMENITIES.length || body.amenities.some((value) => !AMENITIES.includes(value))) throw invalid('Choose amenities from the supported options.');
  result.amenities = [...new Set(body.amenities)];
  for (const [field, limit] of [['latitude', 90], ['longitude', 180]]) {
    const value = body[field];
    if (typeof value !== 'number' || !Number.isFinite(value) || Math.abs(value) > limit) throw invalid(`Enter a valid ${field}.`);
    result[field] = value;
  }
  if (!Array.isArray(body.images) || body.images.length > 8 || body.images.some((path) => typeof path !== 'string' || !isListingImage(path))) throw invalid('Choose up to eight supported room images.');
  result.images = [...new Set(body.images)];
  return result;
}
export function isListingImage(path) {
  return /^\/assets\/balay-(welcome-room|private-room|shared-room|studio-room|bedspace)\.jpg$/.test(path) || /^\/api\/listing-images\/[0-9a-f-]{36}$/.test(path);
}
