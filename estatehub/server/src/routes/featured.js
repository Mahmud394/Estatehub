const router = require('express').Router();
const c = require('../controllers/featuredController');
const { validate } = require('../middleware/validate');
const { requireAuth, requireRole } = require('../middleware/auth');
const { requestBody } = require('../validators/featuredSchemas');

router.get('/options', c.options);
router.get('/mine', requireAuth, requireRole('broker'), c.mine);
router.post('/request', requireAuth, requireRole('broker'), validate(requestBody), c.request);

module.exports = router;
