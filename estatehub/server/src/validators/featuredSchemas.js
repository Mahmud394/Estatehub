const { z } = require('zod');

const period = z.enum(['week', 'month']);
const page = z.coerce.number().int().min(1).default(1);
const limit = z.coerce.number().int().min(1).max(50).default(15);

const requestBody = z.object({
  propertyId: z.coerce.number().int().positive(),
  period,
  paymentRef: z.string().trim().min(4, 'Transaction ID must be at least 4 characters.').max(80, 'Transaction ID is too long.').optional(),
}).strict();

const featureBody = z.object({ period }).strict();
const adminFeaturedQuery = z.object({ page, limit, status: z.enum(['pending', 'active', 'rejected', 'cancelled']).optional() });

module.exports = { requestBody, featureBody, adminFeaturedQuery };
