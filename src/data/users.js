import crypto from 'node:crypto';

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const passwordHash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${passwordHash}`;
}

export const users = [
  {
    id: 1,
    name: 'Alex Santos',
    email: 'tenant@balay.test',
    role: 'tenant',
    passwordHash: hashPassword('tenant123')
  },
  {
    id: 2,
    name: 'Maria Gonzales',
    email: 'landlord@balay.test',
    role: 'landlord',
    passwordHash: hashPassword('landlord123')
  }
];
