# Listings with Price, Location and Amenities

Contributor: GilbertGallanongo (`gilbertgallanongo-alt`). Branch: `listing-with-price,-location-and-amenities`. This work is being integrated on this branch in reviewable commits and has not been pushed.

## Implemented scope

- Public boarding-house cards and details: peso rent, address, barangay, municipality/city, description, room type, available spaces, amenities, images and availability.
- Landlord create, edit and archive. Archive preserves the row and existing references while removing the property from public results.
- Property photo upload, image selection and removal from a listing. Uncheck an image and save to remove it from the gallery.
- School/campus lookup on explicit submission, user confirmation, property map and driving route distance to the selected school. School selection stays in the current tab's session storage.
- MySQL 8 persistence and repeatable migrations; 20 fictional demo listings, all labeled as demo content.
- Server validation, parameterized database values, role/ownership checks, safe DOM text rendering, HTTP errors, provider failures and browser checks.

Existing login, registration and session code is reused, not replaced. Dedicated property search/filtering, messaging, tenant schedules, rent payments and dashboards remain other members' responsibilities.

## Local setup

1. Use Node.js 22+ and MySQL 8.0.16+.
2. Copy `.env.example` to `.env`. Set your local MySQL host, port, database, username and password. The local user's server uses port 3307; other machines may use 3306. Never commit `.env`.
3. For a new database, run `src/db/schema.sql` in MySQL Workbench. It creates the supplied shared schema without deleting rows. It also replaces the supplied balance views; see `mysql-setup.md`.
4. Run `npm install`, then `npm run migrate`.
5. Optionally run `npm run seed` for 20 fictional listing records.
6. Run `npm start` or `npm run dev`. Open `/boarding-houses` and `/manage-listings` at the configured port.

`npm start` loads `.env` when present. Production environment settings take precedence. Migration/seed scripts are explicit and are not run on every request or server startup.

## Authentication integration

Requests reuse the collaborator's `requireAuth` and `requireRole('landlord')` middleware and `balayToken` Bearer token from session storage. The listing repository resolves landlord ownership using the authenticated email and database role; it does not trust a landlord ID supplied by a browser.

The current authentication module keeps accounts and sessions **in memory**. A small listing integration bridge copies the authenticated existing landlord identity and its password hash to the shared `users` table only when the foreign-key record is missing. A conflicting database role is rejected. No student accounts are created by the listing module. The listing seed uses the existing demo landlord, not a new authentication implementation.

This bridge does not make authentication durable. Collaborators must persist account identities and sessions before public deployment: registrations currently disappear on restart, and email uniqueness/ownership must be enforced by their persistent authentication store. The listing module assumes that the existing authentication provider has correctly authenticated ownership of an email. Do not treat this development login as production authentication.

## Database changes

`src/db/migrate.js` checks existing columns and constraints before applying additions, so it can be rerun after the supplied schema or the earlier listing migration. DDL is not a transactional migration rollback system.

| Resource | Added data |
| --- | --- |
| `listings` | barangay, room type, available spaces, latitude, longitude, JSON image paths, archive timestamp, updated timestamp, demo flag |
| `listing_images` | UUID, landlord FK, sanitized JPEG bytes and creation timestamp |

Uploaded bytes are stored in MySQL so they do not depend on a deployment server's ephemeral filesystem. Up to 8 images can be attached to a listing; each upload is at most 5 MB and 24 megapixels. JPEG, PNG and WebP inputs are decoded, auto-oriented, resized to at most 1600 pixels per edge, re-encoded as JPEG and stripped of source metadata. SVG and animated formats are rejected. A landlord may upload up to 100 images. Uploads are public property photos; detaching an image does not delete its stored bytes or public URL. Automatic orphan cleanup is not implemented.

## API

Success responses use `{ "data": ... }`, except metadata options. Errors use `{ "error": "message" }`. Invalid inputs return 400, missing auth 401, wrong role/owner 403, missing listing 404, identity/upload conflicts 409, provider failures 502 and unavailable database configuration/connectivity 503. Unexpected internal errors return generic 500 responses. JSON bodies are limited by Express's default 100 KB limit. The listing list returns at most 100 non-archived records ordered newest first; pagination and dedicated filtering are not implemented here.

| Method | Endpoint | Body / query | Response | Access |
| --- | --- | --- | --- | --- |
| GET | `/api/listings/options` | none | amenities, room types, illustrative image options | Public |
| GET | `/api/listings` | none | `{ "data": [listing] }` | Public |
| GET | `/api/listings/:id` | positive numeric ID | `{ "data": listing }` | Public |
| GET | `/api/listings/mine` | none | `{ "data": [ownedListing] }` | Landlord |
| POST | `/api/listings` | full listing body below | 201 with saved listing | Landlord |
| PUT | `/api/listings/:id` | full listing body below | 200 with updated listing | Owner |
| DELETE | `/api/listings/:id` | none | 204; soft archive | Owner |
| POST | `/api/listing-images` | multipart `image` file | 201 `{ "data": { "url": "/api/listing-images/uuid" } }` | Landlord |
| GET | `/api/listing-images/:uuid` | UUID | JPEG bytes | Public |
| GET | `/api/locations/places?q=...` | school/campus name or address, 3–200 characters | `{ "data": [{ "id", "name", "latitude", "longitude" }] }` | Public |
| GET | `/api/locations/distance/:id` | `latitude`, `longitude` of selected school | `{ "data": { "distance_meters", "duration_seconds", "profile": "driving" } }` | Public |

Example request body (fictional):

```json
{
  "title": "Sample Student Home",
  "description": "Fictional example only.",
  "monthly_rent": "2500.00",
  "address": "Sample Street",
  "barangay": "Sample barangay",
  "city": "Lingayen",
  "room_type": "Private room",
  "available_spaces": 2,
  "is_available": true,
  "latitude": 16.02,
  "longitude": 120.23,
  "amenities": ["Wi-Fi", "Water supply"],
  "images": ["/assets/balay-private-room.jpg"]
}
```

Example validation response: `{ "error": "Monthly rent must be greater than zero, with at most two decimal places." }`.

## Maps and external services

| Service | Purpose and behavior | Key |
| --- | --- | --- |
| [Nominatim](https://operations.osmfoundation.org/policies/nominatim/) | Philippines-only location lookup after explicit submission; identifying User-Agent, global in-process queue with at least 1.1 seconds between starts, no autocomplete, 1-hour bounded cache and same-query in-flight deduplication | No |
| [OSRM](https://project-osrm.org/docs/v26.6.1/http.html) | Driving route distance and duration; no walking-distance claim; 1-hour bounded cache | No |
| [Leaflet](https://leafletjs.com/) with [OpenStreetMap tiles](https://operations.osmfoundation.org/policies/tiles/) | Stored property-coordinate marker, attribution, normal browser tile caching and external map link when tiles fail | No |

Backend provider requests time out after six seconds. Location endpoints allow 20 requests per client IP per minute. Defaults can be changed with `NOMINATIM_URL` and `OSRM_URL`; use trusted configured origins. Limits and caches are per Node process, so use a shared proxy/cache/rate limiter before scaling to multiple instances. No bulk geocoding or tile prefetch is performed. Source tiles are loaded only when property details are opened.

Live checks performed on December 8, 2026: Nominatim returned the PSU Lingayen campus at 16.0320787, 120.2297916; OSRM returned a 2328.7 m driving route from the fictional demo point 16.02, 120.23. These results verify service connectivity only; students may select any returned school/campus and should confirm the address. No distance is hard-coded in application records.

## Validation and verification

```sh
npm test
node --env-file=.env scripts/check-listing-mysql.js
node --env-file=.env scripts/check-listings-browser.js
```

`npm test` runs unit/API tests using mocked external services. The isolated MySQL test is skipped in that command unless the separate verifier provides a guarded test database name. Both verifiers create a randomly named `balay_test_*` database, then remove only that database. They do not edit or archive shared database records. Database creation privileges and installed Chrome are required for the respective verifiers.

The MySQL verifier covers real REST creation, retrieval, update, soft archive, invalid data, missing authentication, wrong owner, upload sanitization, cross-owner image attachment and archived-row preservation. The browser verifier covers school choice and driving-distance output with mocked providers, tile failure fallback, landlord photo upload/publish/edit/archive, 14 requested widths for each page and axe checks at 390, 820 and 1440 pixels. Temporary visual-review captures are kept outside the repository. Automated checks are not a certification or a substitute for physical-device testing.

Results: `docs/test-results.txt`, `docs/listing-mysql-results.txt`, `docs/listing-browser-results.json`.

## Course topic map for this module

| Topic | Working reference |
| --- | --- |
| Variables, types, conditions, arrays, loops, functions | `validateListing`, seed loop, landlord form submission |
| Array/string/object methods | validation deduplication, options rendering, seed names, repository field/value extraction |
| Event/callback functions | submit/click handlers, Multer callback middleware, child-process verifier event listeners |
| Sync helpers versus async I/O | synchronous validation, asynchronous database/image/provider services |
| Promises and async/await | repositories and provider services; distance `.then().catch()` chain; UI `try/catch/finally` |
| ES modules, built-ins | `import/export`; `fs/promises`, `path`, `crypto`, `url`, `child_process`, `net` |
| HTTP, REST, Express middleware | listing/image/location routers, auth middleware reuse, centralized errors |
| Database operations | MySQL prepared values, migrations, seeds, image persistence |

Group-wide requirements for a specific Node callback API and `.then().catch().finally()` chain must be coordinated across modules; unrelated demonstration code has not been added.

## Runtime flow and limits

Publishing: browser validates form → existing Bearer auth/landlord middleware → validate listing → resolve authenticated landlord FK → verify image ownership → parameterized insert/update → return persisted record → refresh owner list. Archiving sets a timestamp instead of removing shared references.

Distance: student explicitly finds/chooses a campus → opens property → browser sends campus coordinates and listing ID → backend loads property coordinates → cached OSRM driving request → display distance with a driving label. Errors display a friendly message without a fabricated distance.

This contribution does not implement or claim full-group deployment, payment, rent tracking, search/filtering, messaging, the group-wide architecture page, 20 accounts per role, or the full 16-section group README. Those require integration with the relevant members. The module is being committed in reviewable increments and has not been pushed.
