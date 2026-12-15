const router = require('express').Router();
const c = require('../controllers/savedSearchController');
const { validate } = require('../middleware/validate');
const { requireAuth, requireRole } = require('../middleware/auth');
const { createBody, updateBody } = require('../validators/savedSearchSchemas');

router.use(requireAuth, requireRole('client'));
router.get('/', c.list);
router.post('/', validate(createBody), c.create);
router.patch('/:id(\\d+)', validate(updateBody), c.update);
router.delete('/:id(\\d+)', c.remove);

module.exports = router;
