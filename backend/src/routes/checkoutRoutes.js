const router = require('express').Router();
const auth = require('../middleware/auth');
const allowRoles = require('../middleware/allowRoles');
const {
  createCheckoutSession,
  getCheckoutSession,
  listCheckoutSessions,
} = require('../controllers/checkoutController');

router.post('/sessions', auth, allowRoles(['user']), createCheckoutSession);
router.get('/sessions', auth, allowRoles(['user', 'admin']), listCheckoutSessions);
router.get('/sessions/:sessionId', auth, allowRoles(['user', 'admin']), getCheckoutSession);

module.exports = router;
