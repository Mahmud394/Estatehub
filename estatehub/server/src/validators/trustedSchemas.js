const { z } = require('zod');

const page = z.coerce.number().int().min(1).default(1);
const limit = z.coerce.number().int().min(1).max(50).default(15);
const text = (max, label, min = 2) =>
  z.string().trim().min(min, `${label} must be at least ${min} characters.`).max(max, `${label} is too long.`);

// Bangladesh mobile: 01XXXXXXXXX, optionally with +88 / 88 in front.
const phone = z.string().trim().regex(/^(?:\+?88)?01[3-9]\d{8}$/, 'Enter a valid Bangladesh mobile number, like 01712345678.');
const url = z.string().trim().max(200).regex(/^https?:\/\/\S+$/i, 'The link must start with http:// or https://');

const requestBody = z.object({
  businessName: text(120, 'Business name'),
  licenseNumber: text(80, 'License number', 3),
  phone,
  pageUrl: url.optional(),
  note: z.string().trim().max(500).optional(),
  paymentRef: z.string().trim().min(4, 'Transaction ID must be at least 4 characters.').max(80, 'Transaction ID is too long.').optional(),
}).strict();

const adminTrustedQuery = z.object({ page, limit, status: z.enum(['pending', 'approved', 'rejected', 'cancelled']).optional() });

module.exports = { requestBody, adminTrustedQuery };
