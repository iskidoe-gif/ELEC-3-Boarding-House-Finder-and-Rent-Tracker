import { api, element, currency, roomImage } from './listing-api.js';
const grid = document.querySelector('#listing-grid');
const status = document.querySelector('#listing-status');
const detail = document.querySelector('#listing-detail');
const detailHeader = document.querySelector('#detail-header');
const detailContent = document.querySelector('#detail-content');
let selectedSchool;
let map;
let detailRequest = 0;
let activeListingId;
let returnFocusTarget;
let returnToListingId;
let returnScrollPosition;
try {
  const stored = JSON.parse(sessionStorage.getItem('balaySchool') || 'null');
  if (stored && typeof stored.name === 'string' && typeof stored.latitude === 'number' && Math.abs(stored.latitude) <= 90 && typeof stored.longitude === 'number' && Math.abs(stored.longitude) <= 180) {
    selectedSchool = stored;
    document.querySelector('#selected-school').textContent = `Selected school: ${stored.name}`;
  }
} catch { sessionStorage.removeItem('balaySchool'); }
async function load() {
  status.textContent = 'Loading boarding houses…';
  grid.replaceChildren();
  try {
    const { data } = await api('/api/listings');
    status.textContent = data.length ? `${data.length} boarding house${data.length === 1 ? '' : 's'}` : 'No boarding houses published yet. Please check again later.';
    for (const listing of data) {
      const card = element('article', undefined, 'property-card');
      card.append(roomImage(listing.images?.[0], listing.title));
      const content = element('div', undefined, 'property-copy');
      if (!listing.images?.[0]?.startsWith('/api/')) content.append(element('p', 'Room inspiration image', 'image-note'));
      content.append(element('p', listing.room_type || 'Room type not specified', 'eyebrow'), element('h3', listing.title), element('p', `${listing.barangay ? `${listing.barangay}, ` : ''}${listing.city}`), element('p', `${currency(listing.monthly_rent)} / month`, 'rent'), element('p', listing.is_available ? `${listing.available_spaces} space(s) available` : 'Currently unavailable', 'availability'));
      const button = element('button', 'View details', 'button');
      button.type = 'button';
      button.addEventListener('click', () => show(listing.id, button));
      content.append(button);
      card.append(content);
      grid.append(card);
    }
  } catch (error) { status.textContent = `${error.message} Use Refresh listings to try again.`; }
}
function backButton() {
  const button = element('button', '← Back to listings', 'text-link detail-back');
  button.type = 'button';
  button.setAttribute('aria-label', 'Back to listings');
  button.addEventListener('click', () => detail.close());
  return button;
}
function chooseSchoolPrompt() {
  const prompt = element('div', undefined, 'distance distance-prompt');
  prompt.append(element('p', 'Choose a school to see this property’s driving distance.'));
  const button = element('button', 'Choose a school', 'button');
  button.type = 'button';
  button.addEventListener('click', () => {
    returnToListingId = activeListingId;
    returnScrollPosition = window.scrollY;
    detail.close();
    const schoolInput = document.querySelector('#school-query');
    document.querySelector('.school-panel').scrollIntoView({ behavior: 'smooth', block: 'start' });
    schoolInput.focus({ preventScroll: true });
  });
  prompt.append(button);
  return prompt;
}
detail.addEventListener('close', () => {
  detailRequest++;
  activeListingId = null;
  map?.remove();
  map = null;
  detail.removeAttribute('aria-busy');
  if (!returnToListingId) {
    if (returnFocusTarget?.isConnected) returnFocusTarget.focus({ preventScroll: true });
    returnFocusTarget = null;
  }
});
async function show(id, trigger) {
  const request = ++detailRequest;
  if (trigger) {
    returnFocusTarget = trigger;
    returnToListingId = null;
    returnScrollPosition = null;
  }
  activeListingId = id;
  if (!detail.open) detail.showModal();
  detail.setAttribute('aria-busy', 'true');
  map?.remove();
  map = null;
  const back = backButton();
  detailHeader.replaceChildren(back);
  detailContent.replaceChildren(element('p', 'Loading property details…'));
  back.focus();
  try {
    const { data: listing } = await api(`/api/listings/${id}`);
    if (request !== detailRequest) return;
    detailContent.replaceChildren();
    const heading = element('h2', listing.title); heading.id = 'detail-title';
    const description = listing.is_demo
      ? 'Sample property for display only. This is not a real rental offer; the address and map location are examples.'
      : listing.description;
    detail.removeAttribute('aria-busy');
    detailContent.append(heading, element('p', `${currency(listing.monthly_rent)} / month`, 'rent'), element('p', [listing.address, listing.barangay, listing.city].filter(Boolean).join(', ')), element('p', description, 'description'));
    const gallery = element('div', undefined, 'detail-gallery');
    for (const image of listing.images || []) {
      const figure = element('figure');
      figure.append(roomImage(image, listing.title), element('figcaption', image.startsWith('/api/') ? 'Landlord-uploaded property photo' : 'Room inspiration image', 'image-note'));
      gallery.append(figure);
    }
    detailContent.append(gallery, element('p', 'Images marked as room inspiration are illustrative. Confirm current room condition and availability with the landlord.', 'image-note'), element('h3', 'Everyday essentials'));
    const amenities = element('ul', undefined, 'amenity-list');
    for (const amenity of listing.amenities) amenities.append(element('li', amenity));
    detailContent.append(amenities, element('p', `${listing.room_type || 'Room type not specified'} · ${listing.is_available ? `${listing.available_spaces} space(s) available` : 'Currently unavailable'}`));
    const distance = selectedSchool ? element('p', 'Checking driving distance…', 'distance') : chooseSchoolPrompt();
    detailContent.append(distance);
    if (selectedSchool) {
      api(`/api/locations/distance/${listing.id}?${new URLSearchParams({ latitude: selectedSchool.latitude, longitude: selectedSchool.longitude })}`).then(({ data }) => {
        distance.textContent = `${(data.distance_meters / 1000).toFixed(1)} km driving route to ${selectedSchool.name}. This is not walking distance.`;
      }).catch((error) => { distance.textContent = error.message; });
    }
    if (listing.latitude !== null && listing.longitude !== null) {
      const mapNode = element('div', undefined, 'property-map');
      mapNode.setAttribute('aria-label', 'Property location map');
      detailContent.append(mapNode);
      const fallback = element('a', 'Open location in OpenStreetMap', 'text-link');
      fallback.href = `https://www.openstreetmap.org/?mlat=${listing.latitude}&mlon=${listing.longitude}#map=17/${listing.latitude}/${listing.longitude}`;
      fallback.target = '_blank'; fallback.rel = 'noopener noreferrer';
      detailContent.append(fallback);
      if (window.L) {
        map = L.map(mapNode).setView([listing.latitude, listing.longitude], 16);
        const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(map);
        L.marker([listing.latitude, listing.longitude]).addTo(map).bindPopup(element('span', listing.title));
        tiles.on('tileerror', () => { fallback.textContent = 'Map tiles unavailable. Open location in OpenStreetMap'; });
      }
    }
  } catch (error) {
    if (request !== detailRequest) return;
    detail.removeAttribute('aria-busy');
    detailHeader.replaceChildren(backButton());
    detailContent.replaceChildren(element('p', error.message));
  }
}
document.querySelector('#reload').addEventListener('click', load);
document.querySelector('#school-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const results = document.querySelector('#school-results');
  const button = event.submitter; button.disabled = true;
  results.textContent = 'Finding school locations…';
  try {
    const { data } = await api(`/api/locations/places?${new URLSearchParams({ q: document.querySelector('#school-query').value })}`);
    results.replaceChildren();
    if (!data.length) results.textContent = 'No matching school found. Try the full name and municipality.';
    for (const school of data) {
      const choice = element('button', school.name, 'school-choice'); choice.type = 'button';
      choice.addEventListener('click', () => {
        selectedSchool = school;
        sessionStorage.setItem('balaySchool', JSON.stringify(school));
        document.querySelector('#selected-school').textContent = `Selected school: ${school.name}. Open a property to check its driving distance.`;
        results.replaceChildren();
        const listingId = returnToListingId;
        returnToListingId = null;
        if (listingId) {
          window.scrollTo({ top: returnScrollPosition, behavior: 'instant' });
          returnScrollPosition = null;
          show(listingId);
        }
      });
      results.append(choice);
    }
  } catch (error) { results.textContent = error.message; }
  finally { button.disabled = false; }
});
load();
