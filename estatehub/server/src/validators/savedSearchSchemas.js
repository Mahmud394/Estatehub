const { z } = require('zod');
const { listQuerySchema } = require('./propertySchemas');

// Same filters as the property search page, without sort and paging. At least one filter is required.
const filtersSchema = listQuerySchema
  .pick({ q: true, city: true, area: true, category: true, purpose: true, minPrice: true, maxPrice: true, minSize: true, maxSize: true, bedrooms: true })
  .strict()
  .refine((f) => Object.values(f).some((v) => v !== undefined && v !== ''), { message: 'Choose at least one filter before saving.' });

const name = z.string().trim().min(2, 'Name must be at least 2 characters.').max(80, 'Name is too long.');

const createBody = z.object({ name, filters: filtersSchema, alertEnabled: z.boolean().optional() }).strict();
const updateBody = z.object({ name: name.optional(), alertEnabled: z.boolean().optional() }).strict()
  .refine((b) => b.name !== undefined || b.alertEnabled !== undefined, { message: 'Nothing to change.' });
const checkoutBody = z.object({
  period: z.enum(['monthly', 'yearly']),
  paymentRef: z.string().trim().min(4, 'Transaction ID must be at least 4 characters.').max(80, 'Transaction ID is too long.').optional(),
}).strict();

module.exports = { filtersSchema, createBody, updateBody, checkoutBody };
