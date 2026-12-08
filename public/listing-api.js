export async function api(path, options = {}) {
  const headers = { ...options.headers };
  if (options.body && !(options.body instanceof FormData)) headers['Content-Type'] = 'application/json';
  const token = sessionStorage.getItem('balayToken');
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(path, { ...options, headers });
  if (response.status === 204) return null;
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || 'Unable to complete the request. Please try again.');
  return body;
}
export function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}
export const currency = (value) => new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', maximumFractionDigits: 2 }).format(Number(value));
export function roomImage(path, title) {
  const image = document.createElement('img');
  // Only local approved illustrations are accepted by this module.
  image.src = /^(\/assets\/balay-[a-z-]+\.jpg|\/api\/listing-images\/[0-9a-f-]{36})$/.test(path || '') ? path : '/assets/balay-welcome-room.jpg';
  image.alt = `${title} — ${path?.startsWith('/api/') ? 'property photo' : 'room inspiration'}`;
  image.loading = 'lazy';
  image.width = 720;
  image.height = 480;
  return image;
}
