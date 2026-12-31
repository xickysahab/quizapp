import { Router } from 'express';
import { getHosts, login, register, setHostActive } from '../controllers/auth.controller';
import { authenticateHost, requireAdmin } from '../middleware/auth.middleware';
import { rateLimit } from '../utils/rateLimit';

const router = Router();

// Hosts are a handful of people, so a tight per-IP limit is safe here and stops
// the admin password from being brute forced.
const loginLimiter = rateLimit({
  name: 'login',
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: 'Too many login attempts. Please try again in a few minutes.',
  // Behind a proxy the whole hall can share one address. Counting per account keeps
  // a stranger's wrong guesses from locking the host out in the middle of a show.
  by: (req) => String(req.body?.email ?? '').trim().toLowerCase(),
});

router.post('/register', authenticateHost, register);
router.post('/login', loginLimiter, login);
router.get('/hosts', authenticateHost, requireAdmin, getHosts);
router.put('/hosts/:id', authenticateHost, requireAdmin, setHostActive);

export default router;
