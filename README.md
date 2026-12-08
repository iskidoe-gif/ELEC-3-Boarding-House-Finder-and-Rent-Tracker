# Boarding House Finder and Rent Tracker

CS-10 · ELEC3 · Welcome page preview. Balay is the selected project brand.

Balay includes the public welcome page, demo role-based registration and sign-in, a student dashboard, and a MySQL-backed landlord listing module. Student dashboard listings, inquiries, rental details, due dates, and payment history are sample content only; they are not real listings or financial records. The listing module supports listing management, photo uploads, school selection, maps, and driving distance.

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

Includes responsive navigation, a split hero, three housing considerations, informational room types, a student housing guide, landlord preparation guidance, an about section, and a footer. Navigation links to the login page, public listings, and landlord listing management. Sign-in links open the demo authentication page; guests can continue to the public page.

The hero and room-type sections use locally saved room inspiration images. These do not represent available rentals or actual property records.

The green/off-white palette uses system sans-serif fonts and local assets. Accessibility includes a skip link, visible focus, semantic landmarks, a keyboard-operable mobile menu, reduced-motion support, and navigation that stays usable without JavaScript.

## Demo sign-in and student dashboard

The login page supports student and landlord demo accounts. The student account opens a dashboard with sample boarding houses, recent inquiries, current rental information, upcoming rent due dates, and payment history. A demo-data notice appears above these modules; none of those records are connected to a database.

Demo credentials:

| Role | Email | Password |
| --- | --- | --- |
| Student | `tenant@balay.test` | `tenant123` |
| Landlord | `landlord@balay.test` | `landlord123` |

Authentication users and sessions are held in memory for this prototype. Newly registered accounts and active sessions are lost when the server restarts; this is not production authentication or persistent storage.

## Files

| Path | Purpose |
| --- | --- |
| `public/index.html` | Welcome content, navigation and room photography |
| `public/styles.css` | Responsive styling |
| `public/welcome.js` | Mobile navigation and current year |
| `public/login.html` | Role-based login and registration form |
| `public/login.js` | Login, registration and guest navigation |
| `public/login.css` | Responsive authentication styling |
| `public/student-account.html` | Student account and dashboard modules |
| `public/student-account.js` | Loads the signed-in student and handles logout |
| `public/student-account.css` | Student dashboard styling |
| `public/assets/mark.svg` | Balay brand mark |
| `src/app.js` | Page routes, auth APIs, static delivery and security headers |
| `src/routes/auth.js` | Registration, login, session lookup and logout endpoints |
| `src/routes/dashboard.js` | Role-protected dashboard API endpoints |
| `src/services/auth.js` | Demo users, password verification and in-memory sessions |
| `src/server.js` | Starts the server using `PORT` |
| `test/welcome.test.js` | Page delivery, account routes, and security checks |
| `test/auth.test.js` | Registration, login, session and role authorization tests |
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

The Balay welcome page is already integrated in commit `ef624ab` (`feat: implement responsive Balay welcome page`). The student dashboard uses sample-only listings, inquiries, rental details, due dates, and payment history. The listing module is a separate contribution on this branch, committed locally in reviewable increments and not pushed; it does not claim full-group deployment.

## Listing module

See [listing implementation and API documentation](docs/listings.md) for setup, schema changes, endpoint examples, authentication integration, photo limits, school/map services, test commands, course-topic references and remaining group integration work. Review at `/boarding-houses` and `/manage-listings`.
