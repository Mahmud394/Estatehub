const router = require('express').Router();
const c = require('../controllers/trustedController');
const { validate } = require('../middleware/validate');
const { requireAuth, requireRole } = require('../middleware/auth');
const { requestBody } = require('../validators/trustedSchemas');

router.get('/options', c.options);
router.get('/me', requireAuth, requireRole('broker'), c.me);
router.post('/request', requireAuth, requireRole('broker'), validate(requestBody), c.request);

module.exports = router;
