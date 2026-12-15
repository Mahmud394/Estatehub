// Client plans. Free: a couple of saved searches. Premium: many saved searches plus alerts for new listings.
// Premium itself is stored in the same `subscriptions` table as broker plans (see subscriptionService).
const env = require('../config/env');

const PERIODS = { monthly: { months: 1 }, yearly: { months: 12 } };

const priceFor = (period) => (period === 'yearly' ? env.clientPlan.yearlyPrice : env.clientPlan.monthlyPrice);
const savedSearchLimit = (isPremium) => (isPremium ? env.clientPlan.premiumSavedSearches : env.clientPlan.freeSavedSearches);
const canSaveSearch = (isPremium, count) => count < savedSearchLimit(isPremium);
const canUseAlerts = (isPremium) => !!isPremium;

module.exports = { PERIODS, priceFor, savedSearchLimit, canSaveSearch, canUseAlerts };
