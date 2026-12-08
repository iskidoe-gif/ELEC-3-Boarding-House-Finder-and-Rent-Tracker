import { api, element, currency, roomImage } from './listing-api.js';
const form = document.querySelector('#listing-form');
const message = document.querySelector('#form-message');
let editing;
let records = [];
function addImageChoice(path, checked = false) {
  const existing = [...form.querySelectorAll('[name="images"]')].find((input) => input.value === path);
  if (existing) { existing.checked = checked; return; }
  const label = element('label', undefined, 'check-label image-option');
  const input = document.createElement('input'); input.type = 'checkbox'; input.name = 'images'; input.value = path; input.checked = checked;
  const name = path.startsWith('/api/') ? 'Uploaded property photo' : path.split('/').pop().replace('balay-', '').replace('.jpg', '').replaceAll('-', ' ');
  label.append(input, roomImage(path, 'Room'), document.createTextNode(name)); document.querySelector('#images').append(label);
}
function reset() { editing = null; form.reset(); message.textContent = ''; document.querySelector('#save').textContent = 'Publish listing'; }
async function list() {
  const status = document.querySelector('#own-status'); status.textContent = 'Loading your listings…';
  const container = document.querySelector('#own-listings'); container.replaceChildren();
  try {
    const { data } = await api('/api/listings/mine'); records = data;
    status.textContent = records.length ? `${records.length} listing(s)` : 'You have no listings yet.';
    for (const record of records) {
      const card = element('article', undefined, 'manage-item');
      card.append(element('h3', record.title), element('p', `${currency(record.monthly_rent)} / month`));
      const edit = element('button', 'Edit', 'text-link'); edit.type = 'button';
      edit.addEventListener('click', () => {
        editing = record.id;
        for (const field of ['title', 'description', 'monthly_rent', 'room_type', 'available_spaces', 'address', 'barangay', 'city', 'latitude', 'longitude']) form.elements[field].value = record[field] ?? '';
        form.elements.is_available.checked = record.is_available;
        for (const path of record.images) addImageChoice(path);
        for (const checkbox of form.querySelectorAll('[name="amenities"]')) checkbox.checked = record.amenities.includes(checkbox.value);
        for (const checkbox of form.querySelectorAll('[name="images"]')) checkbox.checked = record.images.includes(checkbox.value);
        document.querySelector('#save').textContent = 'Save changes'; message.textContent = `Editing ${record.title}`; form.elements.title.focus();
      });
      const archive = element('button', 'Archive', 'text-link'); archive.type = 'button';
      archive.addEventListener('click', async () => {
        if (!confirm(`Archive “${record.title}”? It will no longer appear in public listings.`)) return;
        archive.disabled = true;
        try { await api(`/api/listings/${record.id}`, { method: 'DELETE' }); if (editing === record.id) reset(); await list(); }
        catch (error) { status.textContent = error.message; archive.disabled = false; }
      });
      card.append(edit, archive); container.append(card);
    }
  } catch (error) { status.textContent = error.message; }
}
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(form));
  for (const field of ['available_spaces', 'latitude', 'longitude']) data[field] = Number(data[field]);
  data.is_available = form.elements.is_available.checked;
  data.amenities = [...form.querySelectorAll('[name="amenities"]:checked')].map((input) => input.value);
  data.images = [...form.querySelectorAll('[name="images"]:checked')].map((input) => input.value);
  const save = document.querySelector('#save'); save.disabled = true; message.textContent = 'Saving listing…';
  try {
    await api(`/api/listings${editing ? `/${editing}` : ''}`, { method: editing ? 'PUT' : 'POST', body: JSON.stringify(data) });
    reset(); message.textContent = 'Listing saved successfully.'; await list();
  } catch (error) { message.textContent = error.message; }
  finally { save.disabled = false; }
});
document.querySelector('#clear-listing').addEventListener('click', reset);
document.querySelector('#upload-photo').addEventListener('click', async (event) => {
  const status = document.querySelector('#upload-status');
  const file = document.querySelector('#photo-upload').files[0];
  if (!file) { status.textContent = 'Choose a photo first.'; return; }
  if (file.size > 5 * 1024 * 1024) { status.textContent = 'Choose an image up to 5 MB.'; return; }
  if (form.querySelectorAll('[name="images"]:checked').length >= 8) { status.textContent = 'A listing can have up to eight images. Uncheck an image first.'; return; }
  event.target.disabled = true; status.textContent = 'Uploading photo…';
  try {
    const body = new FormData(); body.append('image', file);
    const { data } = await api('/api/listing-images', { method: 'POST', body });
    addImageChoice(data.url, true); status.textContent = 'Photo uploaded. Save the listing to attach it.'; document.querySelector('#photo-upload').value = '';
  } catch (error) { status.textContent = error.message; }
  finally { event.target.disabled = false; }
});
document.querySelector('#refresh').addEventListener('click', list);
document.querySelector('#locate').addEventListener('click', async (event) => {
  const results = document.querySelector('#address-results'); results.textContent = 'Finding address…'; event.target.disabled = true;
  try {
    const q = ['address', 'barangay', 'city'].map((field) => form.elements[field].value).join(', ');
    const { data } = await api(`/api/locations/places?${new URLSearchParams({ q })}`);
    results.replaceChildren();
    if (!data.length) results.textContent = 'No matching address. Check the address or enter confirmed coordinates manually.';
    for (const place of data) {
      const button = element('button', place.name, 'school-choice'); button.type = 'button';
      button.addEventListener('click', () => { form.elements.latitude.value = place.latitude; form.elements.longitude.value = place.longitude; results.textContent = 'Coordinates selected. Confirm they match the property.'; });
      results.append(button);
    }
  } catch (error) { results.textContent = error.message; }
  finally { event.target.disabled = false; }
});
async function init() {
  const note = document.querySelector('#account-note');
  try {
    const user = await api('/api/auth/me');
    if (user.role !== 'landlord') throw new Error('Listing management is for landlord accounts.');
    const options = await api('/api/listings/options');
    const select = form.elements.room_type;
    for (const type of options.room_types) { const option = element('option', type); option.value = type; select.append(option); }
    for (const amenity of options.amenities) {
      const label = element('label'); const input = document.createElement('input'); input.type = 'checkbox'; input.name = 'amenities'; input.value = amenity;
      label.append(input, document.createTextNode(amenity)); document.querySelector('#amenities').append(label);
    }
    for (const path of options.images) addImageChoice(path);
    form.hidden = false; note.textContent = `Signed in as ${user.name}`; await list();
  } catch (error) {
    note.replaceChildren(document.createTextNode(`${error.message} `));
    const link = element('a', 'Go to sign in', 'text-link'); link.href = '/login'; note.append(link);
  }
}
init();
