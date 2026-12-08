# Boarding House Finder and Rent Tracker

CS-10 · ELEC3 · Welcome page preview. Balay is the selected project brand.

Balay includes the public welcome page, the collaborator's login/registration module, and a MySQL-backed listing module under review. Listing details, owner management, photo uploads, school selection, maps and driving distance are implemented. Dedicated search/filtering, messaging, rent schedules and payments remain outside this contribution.

## Database

MySQL 8 is the selected database. See [MySQL setup](docs/mysql-setup.md) for the cleaned schema, import instructions, and existing-database limitations. The initial schema is `src/db/schema.sql`. The local development database has been initialized. Run `npm run migrate` for the listing additions and optionally `npm run seed` for 20 clearly labeled fictional listings.

## Run locally

Use Node.js 22 or newer:

```sh
npm start
```

Open http://localhost:3000. `npm start` runs `npm install` first. Development mode:

```sh
npm run dev
```

An optional `.env` may set `PORT=3000`; `.env.example` documents the setting. The development command uses `--env-file-if-exists` so a clean checkout also runs without a local `.env`.

## Welcome page

Includes responsive navigation, a split hero, three housing considerations, informational room types, a student housing guide, landlord preparation guidance, an about section, and a footer. Navigation links to the existing login page, public listings and landlord listing management.

The hero and room-type sections use locally saved room inspiration images. These do not represent available rentals or actual property records.

The green/off-white palette uses system sans-serif fonts and local assets. Accessibility includes a skip link, visible focus, semantic landmarks, a keyboard-operable mobile menu, reduced-motion support, and navigation that stays usable without JavaScript.

## Files

| Path | Purpose |
| --- | --- |
| `public/index.html` | Welcome content, navigation and room photography |
| `public/styles.css` | Responsive styling |
| `public/welcome.js` | Mobile navigation and current year |
| `public/assets/mark.svg` | Balay brand mark |
| `src/app.js` | Express static delivery, security headers and error responses |
| `src/server.js` | Starts the server using `PORT` |
| `test/welcome.test.js` | HTTP delivery, private-file handling and security checks |
| `scripts/check-welcome.js` | Browser layout, accessibility and menu checks |
| `docs/test-results.txt` | Genuine Node test output |
| `docs/browser-results.json` | Browser verification results |

## Verification

```sh
npm test
# With npm start running in another terminal:
node scripts/check-welcome.js
```

Browser checks use installed Chrome on Windows. Set `PLAYWRIGHT_CHROME_PATH` for another Chrome installation. The script checks all 14 requested viewport widths, image loading, section links, mobile menu behavior, Escape/focus handling, reduced motion, no-JavaScript navigation, browser errors, and axe accessibility rules at desktop/tablet/mobile sizes. Automated accessibility checks do not replace manual review or testing on physical devices.

The complete group's 16-section course README, architecture page, REST API documentation, database seeds, course-topic mapping, and deployment documentation remain to be integrated with the corresponding implemented modules. This contribution does not claim that the complete course system is finished.

## Review status

The Balay welcome page is already integrated in commit `ef624ab` (`feat: implement responsive Balay welcome page`). The listing module is a separate contribution on this branch, committed locally in reviewable increments and not pushed; it does not claim full-group deployment.

## Listing module

See [listing implementation and API documentation](docs/listings.md) for setup, schema changes, endpoint examples, authentication integration, photo limits, school/map services, test commands, course-topic references and remaining group integration work. Review at `/boarding-houses` and `/manage-listings`.
