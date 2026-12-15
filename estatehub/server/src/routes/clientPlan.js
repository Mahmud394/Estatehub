const router = require('express').Router();
const c = require('../controllers/clientPlanController');
const { validate } = require('../middleware/validate');
const { requireAuth, requireRole } = require('../middleware/auth');
const { checkoutBody } = require('../validators/savedSearchSchemas');

router.get('/me', requireAuth, requireRole('client'), c.me);
router.post('/checkout', requireAuth, requireRole('client'), validate(checkoutBody), c.checkout);

module.exports = router;
