import express from 'express';
import { fileURLToPath } from 'node:url';

export const app = express();
app.disable('x-powered-by');
app.use((_req, res, next) => {
  res.set({
    'Content-Security-Policy': "default-src 'self'; img-src 'self'; script-src 'self'; style-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
  });
  next();
});
app.use(express.static(fileURLToPath(new URL('../public', import.meta.url))));
app.use((_req, res) => res.status(404).json({ error: 'Page not found.' }));
app.use((error, _req, res, _next) => {
  console.error(error.message);
  res.status(500).json({ error: 'Something went wrong. Please try again.' });
});
