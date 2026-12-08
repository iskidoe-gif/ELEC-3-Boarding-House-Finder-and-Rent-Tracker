import { invalid } from '../utils/listing-validation.js';

export function createLocationService(request = fetch) {
  const cache = new Map();
  const pending = new Map();
  let queue = Promise.resolve();
  let lastRequest = 0;
  async function json(url) {
    try {
      const response = await request(url, { headers: { 'User-Agent': 'Balay/1.0 (https://github.com/iskidoe-gif/ELEC-3-Boarding-House-Finder-and-Rent-Tracker)' }, signal: AbortSignal.timeout(6000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.json();
    } catch { throw invalid('Location service is unavailable. Please try again later.', 502); }
  }
  async function cached(key, task) {
    const previous = cache.get(key);
    if (previous && previous.expires > Date.now()) return previous.value;
    if (pending.has(key)) return pending.get(key);
    const work = (async () => {
      try {
        const value = await task();
        if (cache.size >= 200) cache.delete(cache.keys().next().value);
        cache.set(key, { value, expires: Date.now() + 3600000 });
        return value;
      } finally { pending.delete(key); }
    })();
    pending.set(key, work);
    return work;
  }
  return {
    async find(query) {
      if (typeof query !== 'string' || query.trim().length < 3 || query.length > 200) throw invalid('Enter a school name or address from 3 to 200 characters.');
      const text = query.trim();
      return cached(`place:${text.toLowerCase()}`, () => {
        const work = queue.then(async () => {
          await new Promise((resolve) => setTimeout(resolve, Math.max(0, 1100 - (Date.now() - lastRequest))));
          lastRequest = Date.now();
          const url = new URL('/search', process.env.NOMINATIM_URL || 'https://nominatim.openstreetmap.org');
          url.search = new URLSearchParams({ q: text, format: 'jsonv2', countrycodes: 'ph', limit: '5' });
          const data = await json(url);
          if (!Array.isArray(data)) throw invalid('The location service returned an invalid response.', 502);
          return data.map((place) => ({ id: String(place.place_id), name: place.display_name, latitude: Number(place.lat), longitude: Number(place.lon) })).filter((place) => typeof place.name === 'string' && Number.isFinite(place.latitude) && Math.abs(place.latitude) <= 90 && Number.isFinite(place.longitude) && Math.abs(place.longitude) <= 180);
        });
        queue = work.catch(() => {});
        return work;
      });
    },
    async route(from, to) {
      const coordinates = [...from, ...to];
      if (coordinates.length !== 4 || coordinates.some((value, index) => typeof value !== 'number' || !Number.isFinite(value) || Math.abs(value) > (index % 2 ? 180 : 90))) throw invalid('Choose valid property and school locations.');
      return cached(`route:${coordinates.join(',')}`, async () => {
        const url = new URL(`/route/v1/driving/${from[1]},${from[0]};${to[1]},${to[0]}`, process.env.OSRM_URL || 'https://router.project-osrm.org');
        url.search = 'overview=false';
        const data = await json(url);
        const route = data.routes?.[0];
        if (data.code !== 'Ok' || !Number.isFinite(route?.distance) || route.distance < 0 || !Number.isFinite(route?.duration) || route.duration < 0) throw invalid('No driving route was found for these locations.', 502);
        return { distance_meters: route.distance, duration_seconds: route.duration, profile: 'driving' };
      });
    },
  };
}
