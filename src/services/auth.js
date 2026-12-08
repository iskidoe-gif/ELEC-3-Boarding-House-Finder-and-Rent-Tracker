import crypto from 'node:crypto';
import { users } from '../data/users.js';

const sessions = new Map();

export function verifyPassword(password, encodedHash) {
  const [algorithm, salt, storedHash] = encodedHash.split('$');
  if (algorithm !== 'scrypt') return false;

  const derivedHash = crypto.scryptSync(password, salt, 64);
  const existingHash = Buffer.from(storedHash, 'hex');
  return derivedHash.length === existingHash.length &&
    crypto.timingSafeEqual(derivedHash, existingHash);
}

export function authenticate(email, password, role) {
  const normalizedEmail = String(email).trim().toLowerCase();
  const user = users.find((candidate) =>
    candidate.email === normalizedEmail &&
    candidate.role === role
  );

  if (!user || !verifyPassword(password, user.passwordHash)) return null;

  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, { userId: user.id, role: user.role });
  return { token, user: publicUser(user) };
}

export function getSession(authorization) {
  if (!authorization?.startsWith('Bearer ')) return null;
  const token = authorization.slice(7);
  const session = sessions.get(token);
  if (!session) return null;

  const user = users.find((candidate) => candidate.id === session.userId);
  return user ? { token, user: publicUser(user) } : null;
}

export function logout(authorization) {
  if (!authorization?.startsWith('Bearer ')) return;
  sessions.delete(authorization.slice(7));
}

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role
  };
}
