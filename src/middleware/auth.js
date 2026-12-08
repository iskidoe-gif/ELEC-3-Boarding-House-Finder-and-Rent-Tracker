import { getSession } from '../services/auth.js';

export function requireAuth(req, res, next) {
  const session = getSession(req.headers.authorization);
  if (!session) {
    return res.status(401).json({ error: 'Please log in to continue.' });
  }

  req.user = session.user;
  next();
}

export function requireRole(role) {
  return (req, res, next) => {
    if (req.user.role !== role) {
      return res.status(403).json({ error: 'You do not have permission for this page.' });
    }
    next();
  };
}
