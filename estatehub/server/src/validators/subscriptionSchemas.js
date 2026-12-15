const { z } = require('zod');

const period = z.enum(['monthly', 'yearly']);
const page = z.coerce.number().int().min(1).default(1);
const limit = z.coerce.number().int().min(1).max(50).default(15);

// Broker asks for Premium. paymentRef is the bKash/Nagad transaction ID (required in manual mode, checked in the controller).
const checkoutBody = z.object({
  period,
  paymentRef: z.string().trim().min(4, 'Transaction ID must be at least 4 characters.').max(80, 'Transaction ID is too long.').optional(),
}).strict();

const grantBody = z.object({ period }).strict();
const reasonBody = z.object({ reason: z.string().trim().max(500).optional() }).strict();
const adminSubscriptionQuery = z.object({ page, limit, status: z.enum(['pending', 'active', 'rejected', 'cancelled']).optional() });

module.exports = { checkoutBody, grantBody, reasonBody, adminSubscriptionQuery };
