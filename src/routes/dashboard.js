import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

router.get('/tenant', requireAuth, requireRole('tenant'), (req, res) => {
  res.json({
    title: 'Tenant dashboard',
    user: req.user,
    cards: [
      { label: 'Saved houses', value: 8 },
      { label: 'Active rentals', value: 1 },
      { label: 'Due this month', value: '₱4,200' }
    ]
  });
});

router.get('/landlord', requireAuth, requireRole('landlord'), (req, res) => {
  res.json({
    title: 'Landlord dashboard',
    user: req.user,
    cards: [
      { label: 'Listed properties', value: 3 },
      { label: 'Pending applications', value: 5 },
      { label: 'This month income', value: '₱18,400' }
    ]
  });
});

export default router;
