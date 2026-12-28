# Eye Creations

Responsive Next.js App Router storefront, customer portal and staff portal. The application uses TypeScript, Tailwind, PostgreSQL, Supabase Auth and Storage and Razorpay. The editor uses browser transforms and a validated design document. PDF.js loads only when a PDF is selected. No AI service or subscription is required. Use Node 24, npm and a commercial-use host that supports Node, outbound TLS and scheduled commands.

Read [TEST-REPORT.md](TEST-REPORT.md) and [PRODUCTION.md](PRODUCTION.md) before enabling external services. The source does not include any keys, local sessions, database dumps, private files or compiled output.

## Fresh local installation

Use a disposable, unprivileged Linux environment with PostgreSQL binaries, Chromium and Node installed. The sample catalogue, manager account, salted test passwords, local filesystem storage, simulated charges and refunds exist only in the explicit local configuration. Never run this configuration on a public network. Run these commands in the project folder. Use a fresh cluster because setup creates roles and tables.

```bash
npm ci
export PG_SOCKET="$(mktemp -d)"
export LOCAL_TEST=yes
export TEST_PASSWORD="$(openssl rand -hex 24)"
export TEST_PORT=3000
unset SUPABASE_URL DATABASE_URL PG_APP
initdb -D "$PG_SOCKET" -U postgres -A trust
pg_ctl -D "$PG_SOCKET" -l "$PG_SOCKET/log" -o "-k $PG_SOCKET -h ''" start
node --import tsx tests/setup.ts
export PG_APP=yes
npm run lint
npm run typecheck
npm test
npm run build
npm start -- -H 127.0.0.1 -p "$TEST_PORT" &
```

Open http://127.0.0.1:3000. Register a test customer or use manager@example.test with the locally generated TEST_PASSWORD. Use a six-digit PIN beginning with 110, 201 or 122. For development use npm run dev on loopback in place of npm start. Node scripts read the process environment. Next.js also reads .env.local. Keep test variables out of production.

Run the following from the same shell once the local server is ready. Set CHROMIUM if the executable differs from /usr/bin/chromium. Use only on isolated test infrastructure. The Chromium scripts disable the browser sandbox and create sample data. They expect the seed prices, inventory and service area to be unchanged. Recreate the disposable cluster for clean runs.

```bash
PG_APP=no node --import tsx tests/postgres.ts
node tests/smoke.mjs
node tests/portals.mjs
node tests/guards.mjs
node --import tsx tests/concurrency.ts
node --import tsx tests/security.ts
node --import tsx tests/webhooks.ts
npm run maintenance
node --import tsx tests/ledger.ts
```

Setup and the rollback/cleanup fixture tests/postgres.ts use the disposable cluster owner. The application and remaining tests use eye_runtime. Stop the application and use pg_ctl -D "$PG_SOCKET" stop when finished. Setup also regenerates lib/database.types.ts from the local application schema. The two Storage migrations target Supabase only.

## Using the shop

- Search and filter at /shop. Product pages show available variants, a quantity price and the print area. Sign in before attaching files. Choose a garment view, then drag the image or text layer or adjust position, size and angle with the keyboard-accessible controls. A cart line specifies one printable view. Add separate lines for different designs. The mockup clips content outside the print area. It is a placement guide and does not replace a production proof.
- The print-size estimate uses template widths in lib/design.ts. A small image triggers a warning. An operator must confirm actual dimensions, DPI, colour, text overflow, placement, fonts and bleed with the original. The templates assume the supplied product photographs. Calibrate new templates against physical samples. Garment colour selection identifies stock. It does not recolour photos.
- Customers can use /account for addresses, wishlist and links to orders and quotes. /contact stores a private support conversation. At /bulk, add up to 25 distinct variant lines. A staff member prices each line and specifies a deposit percentage. Acceptance occurs at checkout. The quote price replaces retail quantity pricing. Discount, tax and shipping settings apply at checkout. Price and stock are checked again in the database transaction.
- /orders shows payment, proof, production and delivery separately. Approving a proof locks in the current version. A revision requires another proof. Retail requires full payment and bulk orders require at least the deposit before production. The balance and successful QC are required for dispatch. Staff enter carrier and tracking numbers manually. Paid orders have printable invoices. After delivery, customers can request a full refund.
- /admin/Catalogue supports product edits, direct JPEG or PNG uploads, replacement, deactivation and deletion of unused managed images. Enter a lowercase slug and a description. Enter occasions separated by spaces. Use a bundled public image basename or an uploaded image identifier. Create inventory under Stock before listing. Use variant labels like White / M for garment colour and size, or a single label such as Standard. Each variant needs a unique ID. Save the cost per unit, sale price, stock, optional quantity threshold and reduction. A zero threshold disables the tier.
- /admin/Settings manages the logo, business name, contact details, invoice identity, WhatsApp number, policies, cancellation switch, serviceable PIN prefixes and reservation duration. Use international digits only for WhatsApp. The environment number is a fallback. Remove both to disable. Enter monetary values in integer paise, discounts and taxes in basis points and the deposit in whole percent. The server applies the shop discount before item tax and adds flat shipping. Have an accountant validate these rules.
- Staff use Orders to review original artwork, inspect layout specifications, attach proofs, assign a supplier or in-house work, record job cost, waste quantity and waste cost, confirm QC and dispatch. Reports show contribution by paid order and CSV export. Enter mutually exclusive material, production and waste costs. Results exclude overhead, carrier charges and gateway fees. They are operational estimates. Manager-only Staff controls list users and order counts, change access and revoke existing sessions.

## File map

| Path | Purpose |
| --- | --- |
| app/[[...path]]/page.tsx | Storefront, checkout, account, invoices and portal routing |
| app/custom.tsx, app/mockup.tsx, lib/design.ts | Design editor and saved previews |
| app/action/route.ts | Validated mutations, authorization and transactional workflows |
| app/admin.tsx, app/orders.tsx | Operations, quotes, order review and fulfilment |
| lib/payment.ts, lib/events.ts | Gateway, reservations, reconciliation and signed events |
| lib/files.ts, app/file, app/media | Original artwork, previews and catalogue photos |
| scripts/maintenance.ts | Expiry, refunds, storage cleanup and notifications |
| supabase/migrations | Ordered database and Storage migrations |
| .env.example | Empty configuration template |
