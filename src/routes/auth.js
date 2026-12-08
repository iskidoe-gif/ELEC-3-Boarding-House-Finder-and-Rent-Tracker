import { Router } from 'express';
import { authenticate, getSession, logout } from '../services/auth.js';

const router = Router();

router.post('/login', (req, res) => {
  const { email, password, role } = req.body ?? {};

  if (!email || !password || !role) {
    return res.status(400).json({ error: 'Email, password, and role are required.' });
  }

  if (!['tenant', 'landlord'].includes(role)) {
    return res.status(400).json({ error: 'Choose a valid role.' });
  }

  const result = authenticate(email, password, role);
  if (!result) {
    return res.status(401).json({ error: 'Incorrect email, password, or selected role.' });
  }

  res.json(result);
});

router.get('/me', (req, res) => {
  const session = getSession(req.headers.authorization);
  if (!session) {
    return res.status(401).json({ error: 'Please log in to continue.' });
  }
  res.json(session.user);
});

router.post('/logout', (req, res) => {
  logout(req.headers.authorization);
  res.status(204).send();
});

export default router;
