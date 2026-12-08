import express from 'express';
import { fileURLToPath } from 'node:url';
import authRouter from './routes/auth.js';
import dashboardRouter from './routes/dashboard.js';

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
app.use(express.json());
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
  res.status(500).json({ error: 'Something went wrong. Please try again.' });
});

export function createApp() {
  return app;
}
