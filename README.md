# Boarding House Finder and Rent Tracker

CS-10 · ELEC3 · Welcome page preview. Balay is the selected project brand.

The repository currently implements the public welcome page only. No listing management, authentication, search, messaging, rent records, payments, database, or external API has been implemented in this phase.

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

Includes responsive navigation, a split hero, three housing considerations, informational room types, a student housing guide, landlord preparation guidance, an about section, and a footer. All links point to existing sections. Registration and sign-in links will be integrated when the authentication module exists.

The hero and room-type sections use locally saved Pexels stock photographs for inspiration only. They do not represent available rentals. The hero source is located in the Philippines; the other photos are general room references, not verified Philippine properties. Source links and license details are in `docs/photo-credits.md`. There are no sample property records.

The green/off-white palette uses system sans-serif fonts and local assets. Accessibility includes a skip link, visible focus, semantic landmarks, a keyboard-operable mobile menu, reduced-motion support, and navigation that stays usable without JavaScript.

## Files

| Path | Purpose |
| --- | --- |
| `public/index.html` | Welcome content, navigation and room photography |
| `public/styles.css` | Responsive styling |
| `public/welcome.js` | Mobile navigation and current year |
| `public/assets/mark.svg` | Temporary brand mark |
| `src/app.js` | Express static delivery, security headers and error responses |
| `src/server.js` | Starts the server using `PORT` |
| `test/welcome.test.js` | HTTP delivery, private-file handling and security checks |
| `scripts/check-welcome.js` | Browser layout, accessibility and menu checks; captures screenshots |
| `docs/screenshots/` | Actual desktop, tablet and mobile renders |
| `docs/test-results.txt` | Genuine Node test output |
| `docs/browser-results.json` | Browser verification results |

## Verification

```sh
npm test
# With npm start running in another terminal:
node scripts/check-welcome.js
```

Browser checks use installed Chrome on Windows. Set `PLAYWRIGHT_CHROME_PATH` for another Chrome installation. The script checks all 14 requested viewport widths, image loading, section links, mobile menu behavior, Escape/focus handling, reduced motion, no-JavaScript navigation, browser errors, and axe accessibility rules at desktop/tablet/mobile sizes. Automated accessibility checks do not replace manual review or testing on physical devices.

Previews: [desktop](docs/screenshots/welcome-desktop.png), [tablet](docs/screenshots/welcome-tablet.png), [mobile](docs/screenshots/welcome-mobile.png).

The complete group's 16-section course README, architecture page, REST API documentation, database seeds, course-topic mapping, and deployment documentation remain to be integrated with the corresponding implemented modules. This welcome-only README does not claim that the complete course system is finished.

## Review status

The user approved the Balay welcome page for integration into `main`. Commit message: `feat: implement responsive Balay welcome page`. Listing-module development and deployment remain outside this change.
