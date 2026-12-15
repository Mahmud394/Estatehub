// Loads .env and exposes validated settings in one place.
require('dotenv').config();

const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  db: {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'estatehub',
    // Cloud MySQL (Aiven, TiDB Cloud, ...) needs an encrypted connection: set DB_SSL=true
    ...(process.env.DB_SSL === 'true' ? { ssl: { minVersion: 'TLSv1.2', rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false' } } : {}),
  },
  // "Continue with Google". Empty = the Google button is hidden and the endpoint answers 503.
  googleClientId: process.env.GOOGLE_CLIENT_ID || '',
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  // Email notifications. If SMTP_HOST is empty, emails are skipped (in-app notifications still work).
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT) || 587,
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.MAIL_FROM || 'EstateHub <no-reply@estatehub.local>',
  },
  // Broker plans (Free / Premium). PAYMENT_MODE: 'manual' (default) = broker sends money by bKash/Nagad and an admin approves;
  // 'sandbox' = demo checkout that activates Premium instantly (for presentations only, never for real money).
  billing: {
    paymentMode: process.env.PAYMENT_MODE === 'sandbox' ? 'sandbox' : 'manual',
    freeListingLimit: Number(process.env.FREE_LISTING_LIMIT) || 5,
    monthlyPrice: Number(process.env.PREMIUM_MONTHLY_PRICE) || 999,
    yearlyPrice: Number(process.env.PREMIUM_YEARLY_PRICE) || 9990,
    payNumber: process.env.PAYMENT_NUMBER || '', // bKash / Nagad number shown to brokers in manual mode
  },
  // Premium for clients (buyers and renters): more saved searches and alerts for new listings. Prices in BDT.
  clientPlan: {
    monthlyPrice: Number(process.env.CLIENT_PREMIUM_MONTHLY) || 199,
    yearlyPrice: Number(process.env.CLIENT_PREMIUM_YEARLY) || 1990,
    freeSavedSearches: Number(process.env.FREE_SAVED_SEARCHES) || 2,
    premiumSavedSearches: Number(process.env.PREMIUM_SAVED_SEARCHES) || 20,
  },
  // Trusted broker badge (paid extra check, valid 12 months). Price in BDT.
  trusted: { price: Number(process.env.TRUSTED_PRICE) || 1500, months: 12 },
  // Featured listings (paid placement at the top of search). Prices in BDT.
  featured: {
    weekPrice: Number(process.env.FEATURED_PRICE_WEEK) || 299,
    monthPrice: Number(process.env.FEATURED_PRICE_MONTH) || 999,
    maxSlots: Number(process.env.FEATURED_MAX_SLOTS) || 6, // how many listings can be featured at the same time
  },
  // EstateAI. With no LLM_API_KEY the assistant uses its built-in rule-based mode (free, offline).
  // LLM_PROVIDER: 'anthropic' (default) or 'openai' (any OpenAI-compatible API).
  llm: (() => {
    const provider = (process.env.LLM_PROVIDER || 'anthropic').toLowerCase() === 'openai' ? 'openai' : 'anthropic';
    return {
      apiKey: process.env.LLM_API_KEY || '',
      provider,
      model: process.env.LLM_MODEL || (provider === 'openai' ? 'gpt-4o-mini' : 'claude-haiku-5-5'),
      baseUrl: process.env.LLM_BASE_URL || (provider === 'openai' ? 'https://api.openai.com/v1' : 'https://api.anthropic.com'),
      timeoutMs: Number(process.env.LLM_TIMEOUT_MS) || 8000,
    };
  })(),
};

if (!env.jwtSecret || env.jwtSecret.startsWith('change_me')) {
  console.warn('[env] JWT_SECRET is missing or still the default. Set a real secret in server/.env');
}

module.exports = env;
