import { Router } from 'express';
import { authenticate, getSession, logout, registerUser } from '../services/auth.js';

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

router.post('/register', (req, res) => {
  const { name, email, password, role } = req.body ?? {};

  if (
    typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80 ||
    typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
    typeof password !== 'string' || password.length < 8 || password.length > 128 ||
    !['tenant', 'landlord'].includes(role)
  ) {
    return res.status(400).json({
      error: 'Enter a name, valid email, password of 8–128 characters, and a valid role.'
    });
  }

  const result = registerUser({ name, email, password, role });
  if (!result) {
    return res.status(409).json({ error: 'An account with that email already exists.' });
  }

  res.status(201).json(result);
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
