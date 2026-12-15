const router = require('express').Router();
const c = require('../controllers/subscriptionController');
const { validate } = require('../middleware/validate');
const { requireAuth, requireRole } = require('../middleware/auth');
const { checkoutBody } = require('../validators/subscriptionSchemas');

router.get('/plans', c.plans);
router.get('/me', requireAuth, requireRole('broker'), c.me);
router.post('/checkout', requireAuth, requireRole('broker'), validate(checkoutBody), c.checkout);

module.exports = router;
