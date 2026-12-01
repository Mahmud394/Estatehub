# 🏡 EstateHub — Smart Real Estate Marketplace

**Deploy link:** https://estatehub-estatehub-delta.vercel.app/

**EstateHub** is a real-estate marketplace for Bangladesh that helps clients find suitable properties and connect directly with brokers. It provides property listings, advanced search and filtering, messaging, reviews, an admin approval workflow, and **EstateAI**, an assistant that understands natural-language requirements (English, Banglish or Bangla) and finds matching properties from the real database.

**Stack:** React 18 + Vite + Tailwind CSS · Node.js + Express · MySQL · Nodemailer · EstateAI · deployed on Vercel with a Railway MySQL database.

## 📌 Project Overview

Finding the right property can be time-consuming when users need to browse numerous listings and apply many filters by hand. EstateHub simplifies this by combining a modern real-estate marketplace with an AI-powered search assistant.

Users search by location, price, size and category. Brokers manage their own listings. Administrators approve listings, verify brokers, moderate content and oversee platform activity. Every listing is hidden from the public until an admin approves it.

## ✨ Key Features

### 🏠 Property Marketplace
- Browse available properties for sale and rent: land, apartments, houses and commercial.
- Search, filter and sort by location, price, size, rooms and type, with pagination.
- Detailed property pages with photo gallery, broker card and similar properties.
- Featured properties, broker profiles and a home page with a circular property orbit that shows different listings on every refresh.

### 🤖 EstateAI Property Assistant
- Understands requests written in natural language, Banglish and Bangla script, and forgives typos.
- Converts the request into structured search filters and searches **approved listings only**.
- Answers questions with real numbers (average rent, counts, best-rated brokers) and converts katha, bigha, decimal and acre.
- If a place or property does not exist it says sorry honestly and offers real alternatives. It never invents a listing, a price or a broker.

**Example request:**

> I need a 3-bedroom flat in Uttara under 80 lakh.

**How it works:** rule-based NLP by default (free, offline), with an **optional LLM** (set `LLM_API_KEY`) that only helps understand hard sentences. The database and our own templates produce the answer, never the model. Details in the EstateAI section below.

### 👤 User Roles

| Role | What they can do |
|---|---|
| **Visitor** | Browse and search approved listings, view details and photos, see broker profiles and reviews, use EstateAI, register or log in. |
| **Client** | Save favorites, comment on listings, message brokers, rate and review brokers (one review per broker), report content, get notifications. |
| **Broker** | Create, edit and delete own listings with photos, mark them sold or rented, read comments and messages, edit a public profile, and get email notifications. New or changed listings wait for approval, and the account must be verified by an admin. |
| **Admin** | Dashboard counters, approve or reject listings (with a reason), verify or reject brokers, suspend or activate users, hide comments and reviews, resolve reports, read the audit log, send a test email. |

### 💬 Communication and Notifications
- Client-to-broker private messaging and public property comments.
- In-app notification bell and email notifications for relevant activity.
- Broker reviews with a 1 to 5 star rating and a breakdown.

### 🔐 Accounts
- Register and log in with email and password, or **Continue with Google**.
- **Forgot and reset password** by email, a **welcome email**, and a **show/hide password** button on every password field.

### 🎨 Modern User Interface
- Responsive design for desktop, tablet and mobile.
- Animated hero orbit (carousel on small screens or with *Reduce motion*), modern property cards and broker profiles.
- Browser tab title and logo (favicon) that follow the page you are on.

## 🛠️ Technologies Used

| Component | Technology |
|---|---|
| Frontend | React 18, Vite, React Router, Framer Motion, Lucide icons |
| Styling | Tailwind CSS |
| Backend | Node.js, Express.js |
| Programming language | JavaScript |
| Database | MySQL (InnoDB), mysql2 with parameterized queries |
| Validation | zod |
| Authentication | JWT in an HTTP-only cookie, bcryptjs, Google sign-in (verified on the server) |
| Email | Nodemailer over SMTP (Gmail) |
| AI | Rule-based NLP + optional LLM API (Anthropic or any OpenAI-compatible API) |
| File storage | Vercel Blob (cloud) or local `uploads/` (PC) |
| Security | helmet, CORS, express-rate-limit |
| Testing | Node test runner, supertest |
| Hosting | Vercel (site + API), Railway (MySQL), GitHub (auto deploy) |
| Containerization | Docker and docker-compose (optional) |

## 🏗️ System Workflow

1. The client enters property requirements through the search page or EstateAI.
2. EstateAI interprets the sentence and turns it into search filters.
3. Every filter is cleaned and checked (unknown places and strange values are dropped).
4. The backend runs a parameterized SQL search on approved, available listings.
5. The client sees matching properties or an honest "sorry" with real alternatives.
6. The client opens a property and contacts the broker. The broker is notified in the app and by email.

`Client → EstateAI → Backend → MySQL → Matching properties → Client`

**Listing lifecycle:** broker creates a listing (*pending*) → admin approves it (public) or rejects it with a reason → if an approved listing's important fields change, it goes back to *pending*.

## 📂 Project Modules

- **Authentication:** registration, login, Google sign-in, password reset, role-based access.
- **Property management:** create, update, delete and view listings with photos.
- **Search:** filters, keyword search, sorting and pagination.
- **EstateAI:** natural-language understanding, statistics, broker lookup, unit conversion, FAQ.
- **Communication:** comments and private messaging.
- **Notifications:** in-app bell and email.
- **Reviews:** broker ratings and feedback.
- **Moderation:** reports, hide/unhide comments and reviews.
- **Admin:** user, broker and listing management, audit log.


## 📁 Folder Structure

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

## ⚙️ Installation and Setup

> These steps are **only for running on your own computer**. A Vercel deployment does not use them (see [Deploy](#deploy-on-vercel--railway)).

### 1. Get the code

```bash
git clone https://github.com/Mahmud394/Estatehub.git
cd Estatehub/estatehub
```

### 2. Install the tools

**Install first:** [Node.js 18+](https://nodejs.org) (LTS), [MySQL 8](https://dev.mysql.com/downloads/installer/) (remember the root password) and [VS Code](https://code.visualstudio.com).

Then:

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

## 🔧 Environment Variables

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

## 🔑 Accounts, Sign-in and Password Reset

- **Register / log in:** a password needs 8+ characters with a letter and a number. Login uses a JWT in an **HTTP-only cookie**, and the user is re-read from MySQL on every request, so suspending a user takes effect immediately. Admins cannot be registered through the API.
- **Continue with Google:** Google gives the browser a signed ID token, and the server verifies the signature, audience, issuer, expiry and verified email using Node's built-in `crypto` (no extra package). An existing email is logged in and linked; a new email creates an account (client or broker, chosen on the register page).
  - **Setup:** [Google Cloud Console](https://console.cloud.google.com) → APIs & Services → Credentials → OAuth client ID → *Web application*. Add your site URL (and `http://localhost:5173` for local use) under **Authorized JavaScript origins**. Put the client id in `GOOGLE_CLIENT_ID` and `VITE_GOOGLE_CLIENT_ID`. While the consent screen is in *Testing*, add your Gmail under **Test users**.
- **Forgot password:** the user enters an email and gets a one-time link that expires in 30 minutes and works once. Only a SHA-256 hash of the token is stored, and the reply is the same whether or not the account exists.
- **Welcome email:** sent after registration and the first Google sign-in.

## 📧 Emails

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

## 🤖 EstateAI

EstateAI is a natural-language interface to the real database. It cannot invent a property, a price or a broker.

1. **Understand:** `services/ai/nlp.js` reads the sentence (English, Banglish, Bangla script, typos) for purpose, type, place, budget (lakh, crore, k), bedrooms and size. Katha, bigha, decimal and acre are converted (1 katha = 720 sq ft is assumed and stated).
2. **Optional smart mode:** if `LLM_API_KEY` is set, a language model also turns the sentence into JSON filters (`llmClient.js`). Rules win where they found a value; the model only fills gaps and never writes the answer.
3. **Check:** every filter goes through `sanitizeFilters()`; unknown places and strange values are dropped.
4. **Search real data:** parameterized SQL on **approved and available listings only**. Statistics, counts and broker ratings come from read-only queries in `insights.js`.
5. **Answer:** the reply text comes from our templates. Unknown places get an honest "sorry" with real alternatives, never a silent wide search.

Try: `3 bedroom apartment for sale in Uttara under 1 crore` · `cheapest first` · `5 bedroom flat for rent in Mirpur` · `flat for rent in Sylhet` · `average rent in Mirpur` · `best brokers in Uttara` · `convert 5 katha to sqft` · `mirpur e flat bhara 20k` · `what is EstateHub?` · `Should I take a home loan?` (refused: no legal or financial advice).

**Smart mode (optional):** set `LLM_API_KEY` (and optionally `LLM_PROVIDER=anthropic|openai`, `LLM_MODEL`, `LLM_BASE_URL`, `LLM_TIMEOUT_MS`) and restart. The model sees only the typed sentence and the list of place names, never users, messages or addresses. On any failure it falls back to rules automatically. The live site currently runs in rule-based mode.

## 🛡️ Admin Panel

Log in as an admin and open `/admin`:

- **Listings:** filter by status, approve or reject (with a reason). The broker gets a bell notification and an email.
- **Brokers:** verify or reject. Only verified brokers can be messaged or reviewed.
- **Users:** suspend or activate (not yourself or another admin).
- **Moderation:** hide or unhide comments and reviews.
- **Reports:** users can report a listing, comment, review or broker (reason 10 to 500 characters, no self-reports, one open report each). Admins resolve or dismiss them.
- **Audit log:** every admin action, including each time an admin opens a private conversation (read-only).
- **Dashboard:** counters, recent activity and the **Send test email** button.

All `/api/admin/*` routes are behind `requireAuth` + `requireRole('admin')` on the server.

## 🚀 Deploy on Vercel + Railway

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

## 🗄️ Database Scripts

| Command (inside `server`) | What it does |
|---|---|
| `npm run db:init` | **Local only.** Drops tables, recreates them from `schema.sql`, adds demo data. |
| `npm run db:init:prod` | **Cloud.** Creates missing tables (`IF NOT EXISTS`), adds the `users.google_id` column if missing, never deletes, adds no demo data. Safe to repeat. Run it again after updating the code. |
| `npm run create-admin` | Creates the real admin account (hashed password, asks in the terminal). |
| `npm run mail:test` | Sends a test email from the terminal. |

**Tables (13):** users, broker_profiles, properties, property_images, comments, conversations, messages, favorites, reviews, notifications, reports, audit_logs, password_resets. See `docs/er-diagram.md`.

## 🧪 Tests

```bash
cd server
npm test                                   # everything (needs MySQL and db:init once)
node --test tests/*.unit.test.js tests/unit.test.js   # database-free checks
```

- **Integration (MySQL):** permissions and ownership, public pages, comments, messaging privacy, favorites, reviews, EstateAI results, admin and reports. Tests create temporary data and remove it.
- **Unit (no database):** validation, EstateAI parser, Banglish and typos, units, filter cleaning, LLM request formats, storage rules, mail helpers and Google token checks (signature, audience, issuer, expiry, verified email).

## 🔐 Security and Ethical Considerations

- Passwords hashed with bcrypt (cost 12). Login token in an HTTP-only, SameSite cookie (secure in production).
- Every query is parameterized; every request body and query is validated with zod.
- Roles are checked on the server for every request. Hiding a menu link is only cosmetic.
- Rate limits: login and register 20 per 15 minutes, writes 30 per minute, EstateAI 20 per minute.
- helmet headers, CORS limited to `CLIENT_URL`, central error handler with no stack traces.
- Private data: the exact address is shown only to authorised users, conversations are visible only to their two participants (admins read-only and logged), and notifications and emails never contain message text.
- Reset links: random, hashed in the database, 30 minutes, single use. Google tokens are fully verified on the server.
- Do not treat AI recommendations as legal, financial or property-ownership verification. EstateAI refuses to give such advice.
- Protect API keys and sensitive environment variables. Never commit real passwords, tokens or `.env` files, and replace any secret that was ever pasted in public.

## 🩹 Troubleshooting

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

## 🧭 Design Decisions

- **Re-approval:** editing title, description, type, purpose, price, size, rooms, city or area of an approved listing sends it back to *pending*. Changing only availability or the private address does not.
- **Orbit:** each card sits on an ellipse (`x = cos(a)·rx`, `y = sin(a)·ry`), and one animation loop updates only `transform` and `opacity`. Cards pass behind the headline and fade where they overlap text. Hover or focus pauses the orbit, and a Pause button is provided. Screens narrower than 1200px and users with *Reduce motion* get a scrollable carousel. The listings shown are shuffled on every page load.
- **Tab titles:** `TitleManager` holds one list of page titles; property and broker pages set the name once their data loads (`useDocumentTitle`).
- **Honest content:** counts, ratings and popular locations come from the database, and demo data is labelled.
- **Polling, not WebSockets:** chat refreshes every few seconds while the tab is visible, which fits serverless hosting.
- **Keyword search** uses `LIKE` on title, description, area and city.

## ⚠️ Limitations

- No online payment, no WebSocket chat, no map search, no email verification at registration.
- Gmail SMTP is fine for a demo but has sending limits; a real product should use a mail service with its own domain.
- EstateAI is rule-based by default; the live site does not use an LLM unless `LLM_API_KEY` is set.
- Login tokens last 7 days with no refresh flow. Photo upload is one file per request (4 MB) because of the serverless body limit.
- Link previews on social media and search engines show only "EstateHub", because the title is set by JavaScript.
- The footer's contact email and social links are placeholders (`CONTACT` and `SOCIAL_LINKS` in `client/src/components/Footer.jsx`).

## 🗓️ Development Roadmap

| Timeline | Planned work | Status |
|---|---|---|
| Weeks 1–2 | Project setup, database schema, frontend and backend configuration | ✅ Done |
| Weeks 3–4 | Authentication, role permissions, property management, search and filters | ✅ Done |
| Weeks 5–6 | Homepage design, property cards, broker profiles and animations | ✅ Done |
| Weeks 7–8 | Comments, messaging, favorites, reviews and email notifications | ✅ Done |
| Week 9 | EstateAI property assistant and similar-property recommendations | ✅ Done |
| Weeks 10–11 | Admin dashboard, moderation, tests, documentation and Docker support | ✅ Done |
| After | Vercel + Railway deployment, welcome email, forgot password, Continue with Google, show/hide password, favicon, page tab titles, random orbit listings | ✅ Done |

## 🚀 Future Improvements

- Map-based property search.
- Fuller Bangla replies from EstateAI (it already understands Bangla and Banglish input).
- Real-time chat with WebSockets.
- Email verification at registration and online payment.
- Virtual property tours.
- More advanced personalized recommendation models and property comparison tools.
- Enhanced analytics for brokers and administrators.

## 🎯 Project Objectives

- Develop a user-friendly real-estate marketplace.
- Simplify property discovery through search and filtering.
- Connect clients and brokers through direct communication.
- Use AI to interpret natural-language property requirements.
- Recommend relevant properties using only real listing data.
- Keep the platform trustworthy with admin approval, moderation and an audit trail.

## 👥 Team

Developed as an academic capstone project by Software Engineering students.
1. Mahmud Un Nabi https://github.com/Mahmud394
2. Abu Nuhash https://github.com/abunuhash
3. S M Ettehad Montasir https://github.com/pritun259

## 📄 License

This project is developed for educational and academic purposes. A formal open-source license can be added if the project is intended for public reuse.

---

**EstateHub — Find the Right Property, Smarter.** 🏡🤖
