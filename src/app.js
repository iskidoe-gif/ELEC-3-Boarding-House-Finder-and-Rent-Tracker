import express from 'express';
import { fileURLToPath } from 'node:url';
import authRouter from './routes/auth.js';
import dashboardRouter from './routes/dashboard.js';
import { createListingRouter } from './routes/listings.js';
import locationRouter from './routes/locations.js';
import listingImagesRouter from './routes/listing-images.js';

export const app = express();
app.disable('x-powered-by');
app.use((_req, res, next) => {
  res.set({
    'Content-Security-Policy': "default-src 'self'; img-src 'self' data: https://tile.openstreetmap.org; script-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
  });
  next();
});
app.use(express.json());
app.use('/api/listings', createListingRouter());
app.use('/api/locations', locationRouter);
app.use('/api/listing-images', listingImagesRouter);
app.use('/vendor/leaflet', express.static(fileURLToPath(new URL('../node_modules/leaflet/dist', import.meta.url))));
app.get('/boarding-houses', (_req, res) => res.sendFile(fileURLToPath(new URL('../public/listings.html', import.meta.url))));
app.get('/manage-listings', (_req, res) => res.sendFile(fileURLToPath(new URL('../public/manage-listings.html', import.meta.url))));
app.use('/api/auth', authRouter);
app.use('/api/dashboard', dashboardRouter);
app.get('/', (_req, res) => {
  res.sendFile(fileURLToPath(new URL('../public/index.html', import.meta.url)));
});
app.get('/login', (_req, res) => {
  res.sendFile(fileURLToPath(new URL('../public/login.html', import.meta.url)));
});
app.get('/student/account', (_req, res) => {
  res.sendFile(fileURLToPath(new URL('../public/student-account.html', import.meta.url)));
});
app.use(express.static(fileURLToPath(new URL('../public', import.meta.url))));
app.use((_req, res) => res.status(404).json({ error: 'Page not found.' }));
app.use((error, _req, res, _next) => {
  console.error(error.message);
  const status = error.status || (error.name === 'MulterError' ? 400 : error.code === 'ECONNREFUSED' || error.code === 'ER_ACCESS_DENIED_ERROR' ? 503 : error.type === 'entity.parse.failed' ? 400 : 500);
  res.status(status).json({ error: status === 503 ? 'Listings are temporarily unavailable. Please try again later.' : status < 500 ? error.message : status === 502 ? error.message : 'Something went wrong. Please try again.' });
});

export function createApp() {
  return app;
}
