# EstateHub

A real-estate marketplace for Bangladesh. Brokers post land, apartments, houses and commercial property for sale or rent; clients search, save, message and review; an admin approves every listing and moderates the site. Built as a university Software Engineering capstone.

**Live site:** https://estatehub-estatehub-delta.vercel.app

**Stack:** React 18 + Vite + Tailwind CSS (client) · Node.js + Express (API) · MySQL · Nodemailer · EstateAI (built-in assistant) · deployed on Vercel with a Railway MySQL database.

## Contents

1. [Features](#features)
2. [Folder structure](#folder-structure)
3. [Run it on your PC (VS Code)](#run-it-on-your-pc-vs-code)
4. [Environment variables](#environment-variables)
5. [Accounts, sign-in and password reset](#accounts-sign-in-and-password-reset)
6. [Emails](#emails)
7. [EstateAI](#estateai)
8. [Admin panel](#admin-panel)
9. [Deploy on Vercel + Railway](#deploy-on-vercel--railway)
10. [Database scripts](#database-scripts)
11. [Tests](#tests)
12. [Security](#security)
13. [Troubleshooting](#troubleshooting)
14. [Design decisions](#design-decisions)
15. [Limitations](#limitations)
16. [Project history](#project-history)

## Features

| Role | What they can do |
|---|---|
| **Visitor** | Browse and search approved listings (filters, sorting, pagination), view details and photos, see broker profiles and reviews, use EstateAI, register or log in. |
| **Client** | Save favorites, comment on listings, send private messages to brokers, rate and review brokers (one review per broker), report content, get notifications. |
| **Broker** | Create, edit and delete own listings with photos, mark them sold or rented, read comments and messages, edit a public profile. New or changed listings wait for admin approval, and the broker account must be verified by an admin. |
| **Admin** | Dashboard counters, approve or reject listings (with a reason), verify or reject brokers, suspend or activate users, hide comments and reviews, resolve reports, read the audit log, send a test email. |

**For everyone:** register and log in (email and password, or **Continue with Google**), **forgot and reset password**, **show/hide password** button on every password field, welcome email, notification bell, responsive layout, a home page with a circular property orbit that shows different listings on every refresh, and a browser tab title and logo (favicon) that follow the page you are on.

## Folder structure

```
estatehub/
├── api/index.js              Vercel entry: exports the Express app
├── vercel.json               Build settings and rewrites (/api/* -> the API, the rest -> index.html)
├── package.json              Server dependencies for Vercel
├── docker-compose.yml        Optional: run everything with Docker
├── client/                   React + Vite + Tailwind
│   ├── index.html            Title, favicon links
│   ├── public/               favicon.svg, favicon-32.png, favicon-192.png, apple-touch-icon.png
│   ├── .env.example          VITE_GOOGLE_CLIENT_ID
│   └── src/
│       ├── main.jsx, App.jsx
│       ├── context/          AuthContext, FavoritesContext
│       ├── hooks/            useApi, useMediaQuery, usePolling, usePagedAdmin, useDocumentTitle
│       ├── services/api.js   One fetch wrapper for every API call
│       ├── layouts/          MainLayout
│       ├── utils/            format.js, propertyImages.js
│       ├── components/       Navbar, Footer, PropertyCard, PropertyFilters, PropertyOrbit, FormField (with
│       │                     show/hide password), GoogleButton, TitleManager, ProtectedRoute, CommentsSection,
│       │                     ReviewsSection, MessagesView, NotificationBell, ReportButton, AdminBits, ...
│       └── pages/            Home, Properties, PropertyDetails, Brokers, BrokerPublicProfile, Assistant,
│                             Login, Register, ForgotPassword, ResetPassword, Account, Favorites, Messages,
│                             StaticPage (About/Terms/Privacy), NotFound,
│                             broker/ (Dashboard, PropertyForm, Profile, Comments),
│                             admin/ (Layout, Dashboard, Listings, Brokers, Users, Moderation, Reports, Audit)
├── server/                   Express REST API
│   ├── .env.example
│   ├── src/
│   │   ├── server.js, app.js
│   │   ├── config/           env.js, db.js
│   │   ├── routes/           auth, properties, brokers, public, comments, favorites, conversations,
│   │   │                     reviews, notifications, reports, ai, admin, health
│   │   ├── controllers/      one per route file
│   │   ├── services/         mailService, googleAuth, storage, auditService, notificationService,
│   │   │                     propertyService, aiService, ai/ (nlp, knowledge, places, units, insights,
│   │   │                     filters, llmClient)
│   │   ├── validators/       zod schemas
│   │   ├── middleware/       auth, validate, upload, rateLimit, errorHandler
│   │   └── utils/            response, names, initDb, initProd, createAdmin, seedDemo, testMail
│   └── tests/                11 test files (unit and integration)
├── database/schema.sql       All 13 tables, keys and indexes
└── docs/                     api-documentation.md, er-diagram.md, vercel-deploy.md
```

## Run it on your PC (VS Code)

> These steps are **only for running on your own computer**. A Vercel deployment does not use them (see [Deploy](#deploy-on-vercel--railway)).

**Install first:** [Node.js 18+](https://nodejs.org) (LTS), [MySQL 8](https://dev.mysql.com/downloads/installer/) (remember the root password) and [VS Code](https://code.visualstudio.com).

1. In VS Code: **File → Open Folder →** the `estatehub` folder, then **Terminal → New Terminal**.
2. **Backend:**
   ```bash
   cd server
   npm install
   copy .env.example .env        # Mac/Linux: cp .env.example .env
   ```
   Open `server/.env`, set `DB_PASSWORD` (your MySQL root password) and `JWT_SECRET` (a long random string). Never share or commit this file.
3. **Create the database** (MySQL must be running):
   ```bash
   npm run db:init
   ```
   This creates all tables and clearly labelled **demo data**. Demo accounts (password `Demo@12345`):

   | Role | Email |
   |---|---|
   | Admin | admin@gmail.com |
   | Broker | broker1@gmail.com, broker2@gmail.com |
   | Client | client1@gmail.com, client2@gmail.com |

   > `db:init` **drops and recreates** the tables. Use it only on a local or development database.
4. **Start the API:** `npm run dev`, then open http://localhost:5000/api/health. You should see `"database": "up"`.
5. **Start the client** in a second terminal:
   ```bash
   cd client
   npm install
   npm run dev
   ```
   Open http://localhost:5173.

## Environment variables

Set these in `server/.env` on your PC, or in **Vercel → Settings → Environment Variables** when deployed. Never commit real values.

| Variable | Purpose |
|---|---|
| `PORT`, `NODE_ENV` | Server port (5000) and mode. `production` makes the login cookie secure, which breaks plain `http://localhost`, so use `development` locally. |
| `CLIENT_URL` | The site URL, with no trailing slash. Used for CORS and for links inside emails. |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | MySQL connection. Add `DB_SSL=true` only for providers that need SSL (Railway does not). |
| `JWT_SECRET`, `JWT_EXPIRES_IN` | Signs the login token (long random secret, default expiry 7 days). |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | Email sending. Leave `SMTP_HOST` empty to skip emails. On Vercel, enter `MAIL_FROM` **without quotes**. |
| `GOOGLE_CLIENT_ID` (server) and `VITE_GOOGLE_CLIENT_ID` (client) | "Continue with Google". Same client id in both. The `VITE_` one is read at build time, so redeploy after adding it. Leave both empty to hide the button. |
| `BLOB_READ_WRITE_TOKEN` | Photo storage on Vercel Blob. Without it, photos go to the local `uploads/` folder. |
| `LLM_API_KEY` (optional) | Turns on EstateAI's smart mode. Empty = free rule-based mode. |

## Accounts, sign-in and password reset

- **Register / log in:** a password needs 8+ characters with a letter and a number. Login uses a JWT in an **HTTP-only cookie**, and the user is re-read from MySQL on every request, so suspending a user takes effect immediately. Admins cannot be registered through the API.
- **Continue with Google:** Google gives the browser a signed ID token, and the server verifies the signature, audience, issuer, expiry and verified email using Node's built-in `crypto` (no extra package). An existing email is logged in and linked; a new email creates an account (client or broker, chosen on the register page).
  - **Setup:** [Google Cloud Console](https://console.cloud.google.com) → APIs & Services → Credentials → OAuth client ID → *Web application*. Add your site URL (and `http://localhost:5173` for local use) under **Authorized JavaScript origins**. Put the client id in `GOOGLE_CLIENT_ID` and `VITE_GOOGLE_CLIENT_ID`. While the consent screen is in *Testing*, add your Gmail under **Test users**.
- **Forgot password:** the user enters an email and gets a one-time link that expires in 30 minutes and works once. Only a SHA-256 hash of the token is stored, and the reply is the same whether or not the account exists.
- **Welcome email:** sent after registration and the first Google sign-in.

## Emails

Nodemailer sends through any SMTP server (Gmail needs 2-Step Verification and a 16-character **App Password**, no spaces, and `SMTP_USER` must be the same Gmail account that created it).

| When | Who gets it |
|---|---|
| New account (client or broker) | The new user (welcome) |
| Forgot password | The user (reset link, 30 minutes) |
| New message from a client | The broker (first unread message only, so chat does not spam) |
| New comment on a listing | The listing's broker |
| New review | The broker |
| Admin approves or rejects a listing | The broker |
| Admin verifies or rejects a broker | That broker |

Emails never contain message or comment text, only a short sentence and a link. A failed email never breaks the action that caused it. On Vercel the function waits for the email to finish (`waitUntil`).

**Check that email works:** log in as admin → **Dashboard → Send test email**. It sends to your own address and, if it fails, says why (for example "Gmail rejected the login: use a 16-character App Password"). From the terminal: `cd server && npm run mail:test your@email.com`.

## EstateAI

EstateAI is a natural-language interface to the real database. It cannot invent a property, a price or a broker.

1. **Understand:** `services/ai/nlp.js` reads the sentence (English, Banglish, Bangla script, typos) for purpose, type, place, budget (lakh, crore, k), bedrooms and size. Katha, bigha, decimal and acre are converted (1 katha = 720 sq ft is assumed and stated).
2. **Optional smart mode:** if `LLM_API_KEY` is set, a language model also turns the sentence into JSON filters (`llmClient.js`). Rules win where they found a value; the model only fills gaps and never writes the answer.
3. **Check:** every filter goes through `sanitizeFilters()`; unknown places and strange values are dropped.
4. **Search real data:** parameterized SQL on **approved and available listings only**. Statistics, counts and broker ratings come from read-only queries in `insights.js`.
5. **Answer:** the reply text comes from our templates. Unknown places get an honest "sorry" with real alternatives, never a silent wide search.

Try: `3 bedroom apartment for sale in Uttara under 1 crore` · `cheapest first` · `5 bedroom flat for rent in Mirpur` · `flat for rent in Sylhet` · `average rent in Mirpur` · `best brokers in Uttara` · `convert 5 katha to sqft` · `mirpur e flat bhara 20k` · `what is EstateHub?` · `Should I take a home loan?` (refused: no legal or financial advice).

**Smart mode (optional):** set `LLM_API_KEY` (and optionally `LLM_PROVIDER=anthropic|openai`, `LLM_MODEL`, `LLM_BASE_URL`, `LLM_TIMEOUT_MS`) and restart. The model sees only the typed sentence and the list of place names, never users, messages or addresses. On any failure it falls back to rules automatically. The live site currently runs in rule-based mode.

## Admin panel

Log in as an admin and open `/admin`:

- **Listings:** filter by status, approve or reject (with a reason). The broker gets a bell notification and an email.
- **Brokers:** verify or reject. Only verified brokers can be messaged or reviewed.
- **Users:** suspend or activate (not yourself or another admin).
- **Moderation:** hide or unhide comments and reviews.
- **Reports:** users can report a listing, comment, review or broker (reason 10 to 500 characters, no self-reports, one open report each). Admins resolve or dismiss them.
- **Audit log:** every admin action, including each time an admin opens a private conversation (read-only).
- **Dashboard:** counters, recent activity and the **Send test email** button.

All `/api/admin/*` routes are behind `requireAuth` + `requireRole('admin')` on the server.

# V1: Broker subscription (Free / Premium)

Free brokers can have 5 live listings. Premium brokers (monthly or yearly) have unlimited listings.
A Premium plan expires by itself, nothing needs to run in the background.

## Files (new = N, changed = C). Copy them into your project at the same path.

### Database
- N `database/migration_v1_subscriptions.sql`  run this once on your Railway database
- C `database/schema.sql`  adds the `subscriptions` table (for fresh installs)

### Server
- N `server/src/services/subscriptionService.js`  plan rules, Premium check, activation
- N `server/src/controllers/subscriptionController.js`  broker: plans, my plan, request Premium
- N `server/src/controllers/adminSubscriptionController.js`  admin: list, approve, reject, cancel, grant
- N `server/src/routes/subscriptions.js`
- N `server/src/validators/subscriptionSchemas.js`
- C `server/src/routes/index.js`  mounts `/api/subscriptions`
- C `server/src/routes/admin.js`  adds the admin plan routes
- C `server/src/controllers/propertyController.js`  Free listing limit check in `create`
- C `server/src/config/env.js`  new `billing` settings

### Client
- N `client/src/pages/broker/BrokerPlan.jsx`  "My plan" page (compare plans, request Premium, history)
- N `client/src/pages/admin/AdminSubscriptions.jsx`  admin "Plans" tab
- C `client/src/pages/broker/BrokerDashboard.jsx`  plan banner, "Upgrade to add more" when the limit is reached
- C `client/src/App.jsx`  routes `/broker/plan` and `/admin/subscriptions`
- C `client/src/components/Navbar.jsx`  "My plan" link for brokers
- C `client/src/components/TitleManager.jsx`  tab titles for the 2 new pages
- C `client/src/components/AdminBits.jsx`  grey pill colour for cancelled
- C `client/src/pages/admin/AdminLayout.jsx`  "Plans" tab

### Tests
- N `server/tests/subscription.unit.test.js`  6 tests, no database needed (ran here: pass)
- N `server/tests/subscription.test.js`  8 integration tests, need MySQL and the migration

## Steps
1. Copy the files. Run `database/migration_v1_subscriptions.sql` on the database (Railway > MySQL > Data > Query).
2. Optional Vercel environment variables (all have defaults):
   - `PAYMENT_MODE`  `manual` (default) or `sandbox`
   - `PAYMENT_NUMBER`  your bKash/Nagad number shown to brokers
   - `FREE_LISTING_LIMIT` (5), `PREMIUM_MONTHLY_PRICE` (999), `PREMIUM_YEARLY_PRICE` (9990)
3. `git add`, `git commit`, `git push`. Vercel redeploys.
4. Test locally: `cd server`, `npm test`.

## How it works
- `manual` mode: broker sends bKash/Nagad money and enters the transaction ID. An admin checks it in Admin > Plans and presses Approve.
- `sandbox` mode: Premium turns on instantly with no money. Use it only for a demo or presentation, then switch back to `manual`.
- Admin can also give Premium directly (Admin > Plans > "Give Premium to broker"), cancel a plan, or reject a request.
- If a plan is bought while one is still active, the new period starts after the current one ends.
- Rejected listings do not count toward the Free limit. When Premium ends, existing listings stay online.


## Deploy on Vercel + Railway

The React app is served as static files and the Express API runs as one serverless function (`api/index.js`). Full guide: [`docs/vercel-deploy.md`](docs/vercel-deploy.md).

1. **Database:** create a MySQL service on [Railway](https://railway.app) and note the host, port, user, password and database name.
2. **GitHub:** push the project. **Every push to `main` deploys automatically.**
3. **Vercel:** import the repository. If the project sits in a subfolder, set it as the Root Directory. `vercel.json` already sets the install and build commands.
4. **Storage:** create a Vercel Blob store (photos). This adds `BLOB_READ_WRITE_TOKEN`.
5. **Variables:** add everything from the [table above](#environment-variables) in **Settings → Environment Variables** (`CLIENT_URL` = your Vercel URL). **After adding or changing a variable, press Redeploy**, otherwise the old value stays.
6. **Create the tables and the admin** from your PC, with the cloud values in `server/.env`:
   ```bash
   cd server
   npm install
   npm run db:init:prod
   npm run create-admin
   ```
   > **Never run `npm run db:init` against the cloud database.** It drops every table and adds demo data.
7. Open the site, log in as admin, and press **Send test email**.

**What differs on Vercel:** photos go to Vercel Blob one at a time with a 4 MB limit (Vercel's body limit is about 4.5 MB), the database pool is small, emails use `waitUntil`, the function limit is 30 seconds, and `bcryptjs` replaces `bcrypt`.

**Secrets:** if a password, JWT secret or SMTP password was ever pasted in a chat, screenshot or commit, replace it with a new one and redeploy. Never commit `.env`.

**Optional Docker:** `copy .env.docker.example .env`, then `docker compose up --build`, then `docker compose exec server npm run db:init`. Open http://localhost:8080. For demos, not hardened production.

# V2: Featured listings (paid placement at the top of search)

A broker pays to pin one approved listing at the top of search for 7 or 30 days.
Featured listings get a gold "Featured" label and come first on every page of results, in every sort order.
Only a limited number of places exist at the same time (default 6), so "Featured" stays meaningful.
This version builds on V1. Install V1 first.

## Files (new = N, changed = C). Copy them into your project at the same path.

### Database
- N `database/migration_v2_featured.sql`  run ONCE on Railway (adds `properties.featured_until` and the `feature_requests` table)
- C `database/schema.sql`  same changes, for fresh installs
- C `server/src/utils/initProd.js`  `npm run db:init:prod` now also adds `featured_until` if it is missing (safe to repeat)

### Server
- N `server/src/services/featuredService.js`  prices, places left, activation, stop
- N `server/src/controllers/featuredController.js`  broker: options, my listings, request
- N `server/src/controllers/adminFeaturedController.js`  admin: list, approve, reject, stop, feature directly
- N `server/src/routes/featured.js`
- N `server/src/validators/featuredSchemas.js`
- C `server/src/services/propertyService.js`  adds `featured` to every listing and pins featured ones first in search
- C `server/src/routes/index.js`  mounts `/api/featured`
- C `server/src/routes/admin.js`  adds the admin featured routes
- C `server/src/config/env.js`  new `featured` settings

### Client
- N `client/src/pages/broker/BrokerFeatured.jsx`  "Feature a listing" page (choose listing, period, pay, history)
- N `client/src/pages/admin/AdminFeatured.jsx`  admin "Featured" tab
- C `client/src/components/PropertyCard.jsx`  gold Featured label
- C `client/src/pages/PropertyDetails.jsx`  Featured label next to the title
- C `client/src/pages/broker/BrokerDashboard.jsx`  star button on approved listings, Featured tag
- C `client/src/App.jsx`, `client/src/components/Navbar.jsx`, `client/src/components/TitleManager.jsx`, `client/src/pages/admin/AdminLayout.jsx`  routes, menu links, tab titles

### Tests
- N `server/tests/featured.unit.test.js`  5 tests, no database needed
- N `server/tests/featured.test.js`  8 integration tests, need MySQL and the migration

## Steps
1. Copy the files. Run `database/migration_v2_featured.sql` on Railway once. (Do this BEFORE the site redeploys, because search now reads the new column.)
2. Optional Vercel environment variables (defaults in brackets):
   - `FEATURED_PRICE_WEEK` (299), `FEATURED_PRICE_MONTH` (999), `FEATURED_MAX_SLOTS` (6)
   - Payment uses the same `PAYMENT_MODE` and `PAYMENT_NUMBER` as V1.
3. `git add`, `git commit`, `git push`.
4. Test locally: `cd server`, `npm test`.

## How it works
- Broker: Dashboard star button, or menu "Feature a listing". Only approved and available listings can be featured.
- `manual` mode: send bKash/Nagad money, enter the transaction ID, an admin approves in Admin > Featured.
- `sandbox` mode: featured instantly, no money (demos only).
- Admin can also feature a listing directly, reject a request, or stop featuring.
- Paying again while a listing is still featured extends it (the new period starts after the current one) and uses no extra place.
- If a featured listing is edited and goes back to "pending", it is hidden until approved, and the featured time keeps running.


# V3: Trusted Broker badge (paid extra verification)

EstateHub already has a free "Verified broker" tick (an admin approves the broker account). That stays as it is.
V3 adds a second, paid level called **Trusted Broker**: a verified broker pays a fee, sends business details
(business name, trade license number, mobile number, optional website/Facebook page), an admin reviews them and
contacts the broker, then the gold "Trusted" badge shows for 12 months on listings, the broker profile and the brokers page.
The badge expires by itself. This version builds on V1 and V2. Install them first.

## Files (new = N, changed = C). Copy them into your project at the same path.

### Database
- N `database/migration_v3_trusted.sql`  run ONCE on Railway (adds `broker_profiles.trusted_until` and the `trust_requests` table)
- C `database/schema.sql`  same changes, for fresh installs
- C `server/src/utils/initProd.js`  `npm run db:init:prod` also adds `trusted_until` if missing (safe to repeat)

### Server
- N `server/src/services/trustedService.js`  rules, activation, revoke
- N `server/src/controllers/trustedController.js`  broker: options, my status, request
- N `server/src/controllers/adminTrustedController.js`  admin: list, approve, reject, revoke, grant directly
- N `server/src/routes/trusted.js`
- N `server/src/validators/trustedSchemas.js`
- C `server/src/services/propertyService.js`  `broker.trusted` on every listing
- C `server/src/controllers/brokerController.js`  `trusted` on broker list and broker profile
- C `server/src/routes/index.js`, `server/src/routes/admin.js`  new routes
- C `server/src/config/env.js`  new `trusted` settings

### Client
- N `client/src/components/TrustedBadge.jsx`  the gold badge
- N `client/src/pages/broker/BrokerTrusted.jsx`  broker page: status, apply or renew, history
- N `client/src/pages/admin/AdminTrusted.jsx`  admin "Trusted" tab
- C `client/src/components/BrokerCard.jsx`, `client/src/components/PropertyCard.jsx`, `client/src/pages/PropertyDetails.jsx`, `client/src/pages/BrokerPublicProfile.jsx`  show the badge
- C `client/src/pages/broker/BrokerDashboard.jsx`  badge status line
- C `client/src/App.jsx`, `client/src/components/Navbar.jsx`, `client/src/components/TitleManager.jsx`, `client/src/pages/admin/AdminLayout.jsx`  routes, menu, tab titles

### Tests
- N `server/tests/trusted.unit.test.js`  6 tests, no database needed
- N `server/tests/trusted.test.js`  8 integration tests, need MySQL and the migration

## Steps
1. Copy the files. Run `database/migration_v3_trusted.sql` on Railway once, BEFORE the site redeploys (listings and broker pages now read the new column).
2. Optional Vercel environment variable: `TRUSTED_PRICE` (default 1500). Payment uses the same `PAYMENT_MODE` and `PAYMENT_NUMBER` as V1.
3. `git add`, `git commit`, `git push`.
4. Test locally: `cd server`, `npm test`.

## How it works
- Broker must already be verified. Menu: "Trusted badge" (or the line on the dashboard).
- `manual` mode: send bKash/Nagad money, fill the form with the transaction ID. Admin checks it in Admin > Trusted, calls the broker, then Approve or Reject (with a reason).
- `sandbox` mode: badge turns on instantly (demos only).
- Admin can also grant the badge directly, or revoke it (for example after a complaint).
- The mobile number is stored only in `trust_requests` and shown only to admins. It is never in a public API response (there is a test for this).
- Renewing early starts the new 12 months after the current badge ends.
- Rules not decided in code: refund policy if a request is rejected. Decide it and write it in your Terms page.
- Limit: the admin checks the license number by phone or by looking it up. The site does not upload or store license documents.


# V4: Premium for clients (saved searches and alerts)

Clients (buyers and renters) get a Free and a Premium plan.
- Free: 2 saved searches, no alerts.
- Premium: 20 saved searches, plus an alert (bell notification and email with a link) when a NEW listing that matches a saved search is approved.
Premium is paid and approved the same way as the broker plan in V1 and uses the same `subscriptions` table and the same Admin > Plans page.
This version builds on V1, V2 and V3. Install them first.

## Files (new = N, changed = C). Copy them into your project at the same path.

# V5: fix for the Plan / Saved searches "Something went wrong" error + plan popup

## The bug
`server/src/services/subscriptionService.js` in your project contained the code of `routes/subscriptions.js`
(a wrong file was copied over it). So `getPlan` did not exist and every Broker Plan, Client Premium and
Saved searches request failed with a 500. Railway and the database were fine. This zip puts the correct file back.

## New: the plan popup (Free brokers and Free clients only)
- Right after login, register or Google login, a Free broker/client sees a popup: Free vs Premium, with "See Premium plans".
- When a Free user hits a limit (6th listing for brokers, 3rd saved search or turning on alerts for clients), the same popup opens with the exact message.
- Premium users and admins never see it. The backend still enforces every limit.

## Files (N = new, C = changed)
- `server/src/services/subscriptionService.js` (C, the fix)
- `client/src/components/PlanPrompt.jsx` (N)
- `client/src/services/planPrompt.js` (N)
- `client/src/services/api.js` (C: fires the limit event)
- `client/src/context/AuthContext.jsx` (C: marks "just logged in")
- `client/src/App.jsx` (C: mounts the popup)
- `database/migration_v1_subscriptions.sql` (C: your copy held the combined migration; this is the real V1 file, harmless either way)



### Database
- N `database/migration_v4_saved_searches.sql`  run ONCE on Railway (creates `saved_searches` and `saved_search_alerts`)
- C `database/schema.sql`  same tables, for fresh installs

### Server
- N `server/src/services/clientPlanService.js`  limits and prices for clients
- N `server/src/services/savedSearchService.js`  matches a new listing against saved searches and sends alerts
- N `server/src/controllers/savedSearchController.js`  list, save, rename or turn alerts on/off, delete
- N `server/src/controllers/clientPlanController.js`  my plan, request Premium
- N `server/src/routes/savedSearches.js`, `server/src/routes/clientPlan.js`
- N `server/src/validators/savedSearchSchemas.js`
- C `server/src/controllers/adminController.js`  after a listing is approved, alerts are sent (one added line)
- C `server/src/controllers/adminSubscriptionController.js`  clients are sent to /client/plan, and admin can give a client Premium
- C `server/src/routes/admin.js`, `server/src/routes/index.js`  new routes
- C `server/src/config/env.js`  new `clientPlan` settings

### Client
- N `client/src/components/SaveSearchButton.jsx`  "Save this search" on the Properties page
- N `client/src/pages/SavedSearches.jsx`  my saved searches, alert switch, delete
- N `client/src/pages/ClientPlan.jsx`  Free vs Premium, request Premium, history
- C `client/src/pages/Properties.jsx`  shows the save button
- C `client/src/pages/admin/AdminSubscriptions.jsx`  shows broker or client, and a "Give Premium to client" box
- C `client/src/App.jsx`, `client/src/components/Navbar.jsx`, `client/src/components/TitleManager.jsx`  routes, menu, tab titles

### Tests
- N `server/tests/clientplan.unit.test.js`  7 tests, no database needed
- N `server/tests/clientplan.test.js`  8 integration tests, need MySQL and the migration

## Steps
1. Copy the files. Run `database/migration_v4_saved_searches.sql` on Railway once (it only adds tables, nothing is changed).
2. Optional Vercel environment variables (defaults in brackets): `CLIENT_PREMIUM_MONTHLY` (199), `CLIENT_PREMIUM_YEARLY` (1990), `FREE_SAVED_SEARCHES` (2), `PREMIUM_SAVED_SEARCHES` (20). Payment uses `PAYMENT_MODE` and `PAYMENT_NUMBER` from V1.
3. `git add`, `git commit`, `git push`.
4. Test locally: `cd server`, `npm test`.

## How it works
- A client opens Properties, chooses filters, presses "Save this search". The saved filters are the same ones the search page uses.
- Premium: "Alert me about new matches" switch on the Saved searches page.
- When an admin approves a listing, the server checks it against every saved search with alerts on (Premium clients only), using the same query as the website search. Each client is told once per listing, even if the listing is approved again.
- When Premium ends, saved searches stay and alerts pause by themselves.
- Admin can give a client Premium directly (Admin > Plans).
- Limit: alerts are checked when a listing is approved. A listing that is edited and re-approved does not alert again. One approval checks up to 1000 saved searches.


## Database scripts

| Command (inside `server`) | What it does |
|---|---|
| `npm run db:init` | **Local only.** Drops tables, recreates them from `schema.sql`, adds demo data. |
| `npm run db:init:prod` | **Cloud.** Creates missing tables (`IF NOT EXISTS`), adds the `users.google_id` column if missing, never deletes, adds no demo data. Safe to repeat. Run it again after updating the code. |
| `npm run create-admin` | Creates the real admin account (hashed password, asks in the terminal). |
| `npm run mail:test` | Sends a test email from the terminal. |

**Tables (13):** users, broker_profiles, properties, property_images, comments, conversations, messages, favorites, reviews, notifications, reports, audit_logs, password_resets. See `docs/er-diagram.md`.

## Tests

```bash
cd server
npm test                                   # everything (needs MySQL and db:init once)
node --test tests/*.unit.test.js tests/unit.test.js   # database-free checks
```

- **Integration (MySQL):** permissions and ownership, public pages, comments, messaging privacy, favorites, reviews, EstateAI results, admin and reports. Tests create temporary data and remove it.
- **Unit (no database):** validation, EstateAI parser, Banglish and typos, units, filter cleaning, LLM request formats, storage rules, mail helpers and Google token checks (signature, audience, issuer, expiry, verified email).

## Security

- Passwords hashed with bcrypt (cost 12). Login token in an HTTP-only, SameSite cookie (secure in production).
- Every query is parameterized; every request body and query is validated with zod.
- Roles are checked on the server for every request. Hiding a menu link is only cosmetic.
- Rate limits: login and register 20 per 15 minutes, writes 30 per minute, EstateAI 20 per minute.
- helmet headers, CORS limited to `CLIENT_URL`, central error handler with no stack traces.
- Private data: the exact address is shown only to authorised users, conversations are visible only to their two participants (admins read-only and logged), and notifications and emails never contain message text.
- Reset links: random, hashed in the database, 30 minutes, single use. Google tokens are fully verified on the server.

## Troubleshooting

| Problem | Fix |
|---|---|
| `ER_ACCESS_DENIED_ERROR` | Wrong `DB_USER` or `DB_PASSWORD` in `server/.env`. |
| `ECONNREFUSED 3306` | MySQL is not running. |
| "Failed to fetch" on the page | The API is not running on port 5000. |
| Port already in use | Change `PORT` in `server/.env` and the proxy target in `client/vite.config.js`. |
| Cannot log in on `http://localhost` | `NODE_ENV=production` makes the cookie secure. Use `development` locally. |
| Test email says "Gmail rejected the login" | Use a 16-character App Password (2-Step Verification on, no spaces) from the **same** Gmail as `SMTP_USER`, then redeploy. |
| Email links point to the wrong site | Set `CLIENT_URL` to the real URL and redeploy. |
| "Continue with Google" button missing | `VITE_GOOGLE_CLIENT_ID` was added after the last build. Redeploy. |
| Google says "access blocked" | Add your Gmail under Test users, or publish the consent screen. |
| Forgot password or Google login errors after an update | Run `npm run db:init:prod` once (adds the new table and column). |
| Changed a variable on Vercel but nothing changed | Press **Redeploy**. |
| Favicon or tab title does not update | Browsers cache icons. Hard refresh (`Ctrl+Shift+R`) or open a new tab. |
| `npm install` shows "vulnerabilities" | Do not run `npm audit fix --force`; it can break the project. |

## Design decisions

- **Re-approval:** editing title, description, type, purpose, price, size, rooms, city or area of an approved listing sends it back to *pending*. Changing only availability or the private address does not.
- **Orbit:** each card sits on an ellipse (`x = cos(a)·rx`, `y = sin(a)·ry`), and one animation loop updates only `transform` and `opacity`. Cards pass behind the headline and fade where they overlap text. Hover or focus pauses the orbit, and a Pause button is provided. Screens narrower than 1200px and users with *Reduce motion* get a scrollable carousel. The listings shown are shuffled on every page load.
- **Tab titles:** `TitleManager` holds one list of page titles; property and broker pages set the name once their data loads (`useDocumentTitle`).
- **Honest content:** counts, ratings and popular locations come from the database, and demo data is labelled.
- **Polling, not WebSockets:** chat refreshes every few seconds while the tab is visible, which fits serverless hosting.
- **Keyword search** uses `LIKE` on title, description, area and city.

## Limitations

- No online payment, no WebSocket chat, no map search, no email verification at registration.
- Gmail SMTP is fine for a demo but has sending limits; a real product should use a mail service with its own domain.
- EstateAI is rule-based by default; the live site does not use an LLM unless `LLM_API_KEY` is set.
- Login tokens last 7 days with no refresh flow. Photo upload is one file per request (4 MB) because of the serverless body limit.
- Link previews on social media and search engines show only "EstateHub", because the title is set by JavaScript.
- The footer's contact email and social links are placeholders (`CONTACT` and `SOCIAL_LINKS` in `client/src/components/Footer.jsx`).

## Project history

- [x] Phase 1: setup, schema, skeleton
- [x] Phase 2: auth, roles, property CRUD, search, details
- [x] Phase 3: home page and circular property orbit
- [x] Phase 4: comments, messaging, favorites, reviews, notifications, email
- [x] Phase 5: EstateAI (v2: honest, Banglish, statistics, brokers, units)
- [x] Phase 6: admin dashboard, moderation, reports, audit log, tests, Docker
- [x] Deployment: Vercel + Railway + Vercel Blob
- [x] Welcome email, forgot password, Continue with Google, admin test email
- [x] Show/hide password, favicon, page-based tab titles, random orbit listings
