# Contact Us Management System — Shopify App

A Shopify embedded app for managing contact form submissions from your storefront. Built with React Router (Remix), Prisma, and Polaris.

---

## Features

- **Admin Dashboard** — View, filter, and manage contact submissions inside Shopify admin using Polaris components
- **GraphQL API** — Full GraphQL support for creating and querying submissions
- **REST API** — REST endpoints for creating and listing submissions
- **Multi-store Support** — Data is scoped per shop domain; each store sees only its own submissions
- **Submission Types** — Categorize submissions as `enquiry`, `newsletter`, `career`, or `other`
- **Status Tracking** — Track submissions as `new`, `read`, or `replied`
- **CSV Export** — Export filtered submissions as CSV from the admin dashboard
- **Detail Modal** — Click any submission row to view full details
- **Webhook Cleanup** — Automatically deletes store data on `APP_UNINSTALLED`
- **Input Validation** — Validates name, email, phone, message, and type before saving

---

## Tech Stack

| Layer       | Technology                                      |
| ----------- | ----------------------------------------------- |
| Framework   | React Router v7 (Remix) + TypeScript            |
| UI          | Shopify Polaris                                  |
| Database    | Prisma ORM + MySQL (phpMyAdmin)                 |
| Auth        | Shopify App Bridge + OAuth                       |
| API         | GraphQL + REST                                   |
| Build       | Vite                                             |
| Deployment  | Docker-ready                                     |

---

## Project Structure

```
app/
├── db.server.ts                  # Prisma client singleton
├── shopify.server.ts             # Shopify app config & auth utilities
├── models/
│   └── contact.server.ts         # Prisma queries (CRUD, pagination, export)
├── services/
│   └── contact.server.ts         # Validation, business logic, CSV formatting
├── routes/
│   ├── app.tsx                   # App layout (authenticated, nav)
│   ├── app._index.tsx            # Redirects /app → /app/contacts
│   ├── app.contacts.tsx          # Admin dashboard (list, filter, modal, status)
│   ├── app.contacts.export.ts    # CSV export endpoint
│   ├── api.graphql.ts            # GraphQL API (admin authenticated)
│   ├── api.graphql.public.ts     # GraphQL API (storefront via App Proxy)
│   ├── api.contact.ts            # REST API (admin authenticated)
│   ├── api.contact.submit.ts     # REST API (storefront via App Proxy)
│   ├── auth.$.tsx                # OAuth callback handler
│   ├── auth.login/route.tsx      # Login page (direct access fallback)
│   ├── _index/route.tsx          # Public landing page
│   ├── webhooks.app.uninstalled.tsx   # Cleans up data on app uninstall
│   └── webhooks.app.scopes_update.tsx # Handles scope changes
prisma/
├── schema.prisma                 # Database schema (Session + ContactSubmission)
└── migrations/                   # Migration history
```

---

## Database Schema

### ContactSubmission

| Field     | Type     | Description                                   |
| --------- | -------- | --------------------------------------------- |
| id        | Int      | Auto-increment primary key                    |
| shop      | String   | Shopify store domain (multi-store scoping)    |
| name      | String   | Submitter's name                              |
| email     | String   | Submitter's email                             |
| phone     | String?  | Optional phone number                         |
| message   | String   | Message content                               |
| type      | String   | `enquiry` / `newsletter` / `career` / `other` |
| status    | String   | `new` / `read` / `replied`                    |
| createdAt | DateTime | Submission timestamp                          |

---

## API Reference

### GraphQL API (Admin) — `POST /api/graphql`

Requires Shopify admin authentication.

**Create submission:**
```graphql
mutation {
  createContactSubmission(input: {
    name: "John Doe"
    email: "john@example.com"
    phone: "+1234567890"
    message: "I would like to know more about your products"
    type: enquiry
  }) {
    success
    errors { field message }
    submission { id name email type status createdAt }
  }
}
```

**List submissions (with filters):**
```graphql
query {
  contactSubmissions(type: enquiry, status: new, page: 1, limit: 20) {
    total
    totalPages
    submissions { id name email type status message createdAt }
  }
}
```

**Get single submission:**
```graphql
query {
  contactSubmission(id: 1) {
    id name email phone message type status createdAt
  }
}
```

**Update status:**
```graphql
mutation {
  updateContactStatus(id: 1, status: read) {
    success
  }
}
```

### GraphQL API (Public/Storefront) — `POST /api/graphql/public`

Requires App Proxy authentication. Only supports creating submissions.

```graphql
mutation {
  submitContact(
    name: "Jane Smith"
    email: "jane@example.com"
    message: "Please subscribe me to your newsletter"
    type: newsletter
  ) {
    success
    errors { field message }
    submission { id createdAt }
  }
}
```

### REST API (Admin) — `/api/contact`

- `GET /api/contact?type=enquiry&page=1&limit=20` — List submissions
- `POST /api/contact` — Create submission (JSON body)

### REST API (Public/Storefront) — `/api/contact/submit`

- `POST /api/contact/submit` — Submit via JSON or form data (App Proxy auth)

---

## Development

### Prerequisites

- Node.js 20+
- npm
- MySQL 8+ (with phpMyAdmin)
- Shopify CLI (`@shopify/cli`)
- Shopify Partner account with a dev store

### Database Setup

1. Open phpMyAdmin (`http://localhost/phpmyadmin`)
2. Create a new database named `contact_us`
3. Create a `.env` file in the project root:

```env
DATABASE_URL="mysql://username:password@localhost:3306/contact_us"
```

> If your password contains special characters (e.g. `@`), URL-encode them (e.g. `@` → `%40`)

### Setup

```bash
npm install
npm run setup          # Generates Prisma client and runs migrations
shopify app dev        # Starts the dev server
```

### Testing the GraphQL API

1. Open the app in Shopify admin (`/app/contacts`)
2. Open browser DevTools (F12) → Console tab
3. Switch console context dropdown from **top** to your app's iframe (Cloudflare tunnel URL)
4. Run:

```javascript
// Create a submission
fetch("/api/graphql", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    query: `mutation {
      createContactSubmission(input: {
        name: "Test User"
        email: "test@example.com"
        message: "This is a test submission message"
        type: enquiry
      }) { success submission { id name } }
    }`
  })
}).then(r => r.json()).then(d => console.log(JSON.stringify(d, null, 2)));

// List submissions
fetch("/api/graphql", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    query: `query {
      contactSubmissions {
        total
        submissions { id name email type status createdAt }
      }
    }`
  })
}).then(r => r.json()).then(d => console.log(JSON.stringify(d, null, 2)));
```

---

## Pre-Publication Checklist

Before submitting to the Shopify App Store, complete these changes:

### 1. Production Database (Required)

The app is configured to use MySQL. For production, ensure your MySQL database is accessible from your hosting provider. Update the `DATABASE_URL` in your production environment:

```env
DATABASE_URL="mysql://user:password@your-db-host:3306/contact_us"
```

Then run migrations on the production database:
```bash
npx prisma migrate deploy
```

### 2. Deploy to a Cloud Provider (Required)

The app must be hosted on a publicly accessible server. Options:

| Provider                              | Method                     |
| ------------------------------------- | -------------------------- |
| [Fly.io](https://fly.io)             | `flyctl launch` (Dockerfile included) |
| [Railway](https://railway.app)       | Connect GitHub repo        |
| [Render](https://render.com)         | Connect GitHub repo        |
| [Google Cloud Run](https://cloud.google.com/run) | Docker deploy   |

### 3. Configure App Proxy (Required for storefront submissions)

In your Shopify Partner Dashboard:

1. Go to **Apps → contact-us → App setup → App proxy**
2. Configure:
   - **Sub path prefix**: `apps`
   - **Sub path**: `contact-us`
   - **Proxy URL**: `https://your-production-url.com`

Storefront forms will then POST to:
```
https://your-store.myshopify.com/apps/contact-us/api/graphql/public
```

### 4. Remove Test Submission Button (Required)

In `app/routes/app.contacts.tsx`:
- Remove the `secondaryActions` prop from the `<Page>` component
- Remove the `createTest` intent block from the `action` function
- Remove the `submitContact` import

### 5. Set Production Environment Variables (Required)

```env
NODE_ENV=production
SHOPIFY_API_KEY=your_api_key
SHOPIFY_API_SECRET=your_api_secret
SCOPES=write_products
DATABASE_URL=mysql://user:password@host:3306/contact_us
```

### 6. Prepare App Store Listing (Required)

In your Partner Dashboard prepare:
- App name and description
- Screenshots of the admin dashboard
- Privacy policy URL
- App icon (1024x1024)
- Support email / URL

### 7. Security Review (Recommended)

- [ ] All API endpoints validate input
- [ ] All database queries are scoped by shop domain
- [ ] Webhook cleanup works on app uninstall
- [ ] Public endpoints are rate-limited
- [ ] Test with multiple stores to verify data isolation

### 8. Optional Enhancements

- [ ] Email notifications on new submissions
- [ ] Rate limiting on public submission endpoint
- [ ] Search / full-text filter on submissions
- [ ] Bulk actions (mark all as read, delete selected)
- [ ] Submission analytics / charts
- [ ] Delete individual submissions

---

## Deployment

### Using Docker

The included `Dockerfile` is ready for production:

```bash
docker build -t contact-us .
docker run -p 3000:3000 \
  -e DATABASE_URL="mysql://user:password@host:3306/contact_us" \
  -e SHOPIFY_API_KEY="..." \
  -e SHOPIFY_API_SECRET="..." \
  contact-us
```

### Using Shopify CLI

```bash
npm run build
shopify app deploy
```

---

## Troubleshooting

### Login page showing in embedded app

This happens when the OAuth session expires (e.g., after server restart with a new tunnel URL). Navigate to the app through the Shopify admin sidebar or use the preview URL from `shopify app dev`.

### Database tables don't exist

Run the setup script:
```bash
npm run setup
```

### "Server-only module referenced by client" error

Ensure `.server.ts` files are only imported inside `loader`, `action`, or `headers` exports in route files. Do not import them in the default component export.

---

## License

Private — Not for redistribution.
