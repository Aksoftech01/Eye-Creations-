# Eye Creations verification report

The final release was built locally using Node 24, Next.js 16.5.1, PostgreSQL 19 and headless Chromium through Playwright. The application ran in production build mode on loopback with local test services. No hosting, external accounts, credentials or live financial transactions were used.

## Executed checks

| Test | Result | Evidence and scope |
| --- | --- | --- |
| npm run lint | Pass | ESLint completed with no diagnostics |
| npm run typecheck | Pass | Strict TypeScript completed with no diagnostics |
| npm test | Pass | 10 passed, 0 failed. Pricing, stock, role checks, current proof, production gates, deposit, HMAC, quantity tiers, layout bounds and proof email |
| npm run build | Pass | Next Webpack production compilation, type checks, static generation and route tracing completed. App, action, export, private file, public media, PDF worker, robots, sitemap and webhook routes generated |
| tests/setup.ts | Pass | Fresh PostgreSQL cluster. Applied application migrations 001, 003, 004 and 005. Created local Auth stubs, test catalogue and generated schema types |
| tests/postgres.ts | Pass | RLS on application tables, mismatched currency and amount rejected. Three concurrent captures produced one invoice and one amount credited |
| tests/security.ts | Pass | eye_runtime had no superuser or RLS bypass. DDL and audit deletion rejected. Checked public application tables for RLS, anonymous SELECT and authenticated UPDATE. Held unreconciled payment, simulated expiry and late capture, repeated refund processing and refund amount rejection |
| tests/concurrency.ts | Pass | Two HTTP checkouts raced for one unit. One succeeded, the other was rejected. Two concurrent cancellation attempts restored one unit |
| tests/webhooks.ts | Pass | Real handler and local database with injected gateway responses and ephemeral test HMAC. Altered body rejected. Failed attempt followed by capture. Concurrent and repeated payment and refund events produced one invoice and one refund |
| tests/guards.mjs | Pass | Customer role escalation, unauthorized inventory update, oversell and altered price rejected. Checkout replay, cancellation, blocked payment and production after cancellation, manager refund approval and duplicate approval rejection |
| tests/smoke.mjs | Pass | Production Chromium app. Registration, customer exclusion from admin, text and photo upload, owner access, sign-out denial, cart, address, checkout, simulated payment, proof, revision, new proof, explicit approval, job cost, wastage, QC, dispatch, delivery, two-line bulk quote, deposit, balance, delivered order refund request and manager approval |
| tests/portals.mjs | Pass | Four product editors, text, font, colour, rotation and back-view controls. Browser-created single-page PDF preview. Downloaded original matched every input byte and used attachment disposition. Customer CSV denial, manager product photo upload, image retrieval and order CSV download |
| npm run maintenance and tests/ledger.ts | Pass | Ran maintenance twice. Verified delivered order, passed QC, approved proof, waste amount and units, one full refund and a two-line bulk order paid across two charges |
| Archive | Pass | Source-only allowlist, ZIP CRC check and inspection for test password, environment secrets, private folders, build caches and dependencies |

## Layout and workflow coverage

Reviewed supplied home, customization, mobile and full-page references. Compared rendered home, editor and portal screenshots. Automated checks at 390, 820 and 1440 pixels covered the home, catalogue, T-shirt page, account, cart, checkout, orders, bulk, contact, FAQ, policies, a category, an occasion and all ten admin tabs. No horizontal page overflow was detected in the final run. This is representative responsive coverage, not a pixel-by-pixel sign-off or an accessibility certification. Data-heavy screens use the shared visual system since the original kit supplied no separate portal mockups.

An initial browser run caught a server/client event-handler boundary in the cart preview. The preview was made a client component. The final production build and browser journeys passed after the correction. Portal tests wait for the actual header before measuring layouts.

## Simulation and outstanding verification

- Local tests used disposable accounts, test-only scrypt authentication, local private files and simulated payment captures and refunds. The gateway adapter was injected in signed event tests. There were no calls to Razorpay test or live accounts. Verify actual order creation, HMAC callback, provider amounts, capture mode, failed attempts, delayed events, refund settlement and retry behaviour using staging credentials.
- Supabase Auth, hosted role provisioning, TLS and Storage policies remain unverified externally. Storage migrations 002 and 006 require the hosted storage schema. Validate original and preview isolation, public media, signed URL expiry, identity confirmation, account recovery and revocation in staging.
- Email, WhatsApp, analytics and advertising delivery were disabled. Verify the provider, consent behaviour, sandboxed tags, indexing and SEO on the approved origin. Long-term retention, email retries, backup restore, operational load and failure recovery were not simulated.
- PDF originals are untrusted attachments. The client-side raster and basic server checks are not antivirus or content disarm. Review print dimensions and physical templates, single-view mockups, image rights, legal policies, invoice requirements, taxes, actual costs and supplier arrangements before accepting real orders.
- Full per-charge refunds are supported. Partial refunds, disputes, ambiguous provider submissions and settlement discrepancies need staff review. Reporting is a contribution estimate. Shipping and QC use manual staff updates.
- No external penetration test, cross-browser device lab, tax review or production deployment was performed. See PRODUCTION.md for the release gates and recovery plan.
