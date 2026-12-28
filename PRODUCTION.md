# Launch prerequisites and recovery

No deployment, merge, subscription or live-service activation is part of this delivery. Complete these checks in staging before seeking approval to publish.

## 1. Owner decisions and infrastructure

- Approve the brand, image rights, business and contact identity, invoice numbering, tax treatment, service area, returns and cancellation rules, shipping prices, print templates, data retention and customer consent text. Replace sample imagery in public as appropriate. Supplied concept art is illustrative. Product photos and the logo can also be changed from the portal.
- Choose a commercially permitted Node hosting plan and a Supabase project. A single small instance with PostgreSQL pooling, scheduled maintenance and Storage is sufficient to start testing. Check regional data obligations, connection limits, egress, CPU and backup costs. No background queue service is required. Use npm ci and npm run build. Keep node_modules/pdfjs-dist/build/pdf.worker.min.mjs available at runtime. Start with npm start. Serve through HTTPS and preserve the original Host and Origin.
- Copy .env.example into the host's encrypted configuration. Leave LOCAL_TEST, PG_SOCKET and PG_APP unset. Supply SITE_URL as the HTTPS origin. Without it robots.txt excludes indexing, sitemap.xml has no URLs and product structured data is disabled. Verify product canonical URLs, prices and availability before opening indexing.
- Set an 11,200,000-byte upper bound for /action and a 524,288-byte bound for /webhook. Preserve Content-Length and the exact raw webhook bytes. Apply streaming limits and abuse controls at the edge. Only enable TRUST_PROXY=yes if the proxy overwrites X-Real-IP and direct connections to the app are blocked. Never log auth headers, cookies, bodies, email, addresses, artwork or signed URL query strings. Configure application and infrastructure logging accordingly.
- Run the checks in README and review TEST-REPORT. Confirm keyboard access, device compatibility, fulfilment and customer communications with real staff. Obtain approval before publishing or taking live payments.

## 2. Database, accounts and storage

Use an administrative migration connection in Supabase SQL Editor or a secure PostgreSQL migration tool. Record applied versions. Back up existing installations first. For a fresh database apply 001 through 006 in order. For the previous Eye Creations release apply 005 and 006 only. These are one-time migrations. Do not run local setup on hosted infrastructure.

| File | Purpose |
| --- | --- |
| 001_shop.sql | Shop schema, initial settings, RLS and API restrictions |
| 002_storage.sql | Private preview bucket |
| 003_operations.sql | Notification outbox, status trigger, retention and indexes |
| 004_wishlist.sql | Saved products |
| 005_readiness.sql | Runtime role and grants, original artwork metadata, editor documents, quantity tiers, costs, multi-product quotes, reservations, refunds, audit support and rate limits |
| 006_media.sql | Private original files and public catalogue bucket |

Assign eye_runtime a strong unique password through the database management interface or the psql password prompt. Set DATABASE_URL to this role's TLS connection, directly or through the provider's pooler with the corresponding username suffix. The app rejects other production usernames. Supply the provider CA using NODE_EXTRA_CA_CERTS when necessary. Keep owner and migration credentials outside the app. Configure SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY server-side. Restrict the service key to trusted hosts and rotate it after exposure. Never use public environment prefixes.

The application role has table-specific DML grants, no ownership, no DDL grant, no BYPASSRLS and no audit update/delete. The server-only RLS policy permits the trusted runtime to work across customers. Enforce per-user permissions in server code. Do not issue this role to end users. Direct anon and authenticated table grants are revoked. Verify no inherited privileges or unrelated Storage policies open access. Review grants again after migrations. Public catalogue files contain only processed WebP images. Keep artwork and originals private. Preview links expire after 60 seconds. Originals go through an authenticated attachment endpoint. Existing files from the older release only have previews. Prior originals cannot be recovered from those previews.

Configure Supabase Auth site URLs, allowed redirects, sign-up verification, SMTP and account recovery procedures. Register and verify the initial manager in the storefront and sign in. The migration owner then runs the following with the verified UUID.

```sql
update public.customers set role='manager' where id='<verified-user-uuid>';
```

Use Staff for further access changes. Operators manage fulfilment, enquiries and support. Managers also control finances, catalogue, suppliers, settings and access. Role changes revoke all current app sessions for the affected account. Sessions are hashed, expire in one hour and use HTTP-only SameSite=Lax cookies with Secure in production. To disable an account, revoke app sessions and disable the Supabase Auth user. Review and remove dormant access. The app limits requests in PostgreSQL over five-minute windows, with additional action limits. Configure stricter proxy and Supabase limits based on real traffic.

## 3. Payments and stock

Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to the provider's test pair. Set a separate RAZORPAY_WEBHOOK_SECRET. Leave LIVE_VERIFIED unset. Enable automatic capture. Subscribe HTTPS /webhook to payment.captured, payment.failed, order.paid, refund.created, refund.processed and refund.failed. The endpoint checks a SHA-256 HMAC over the raw bytes, deduplicates bodies and re-fetches authoritative gateway state for successful payments and refunds. The checkout callback verifies the order ID and payment ID signature and reconciles independently. Test real provider retries and delayed captures. Only after owner approval and verification, switch to live keys and set LIVE_VERIFIED=yes. Do not mix test and live databases.

Use the same project configuration for a scheduled npm run maintenance every five minutes. Prevent overlapping jobs. Monitor exit status, generic warnings, expired reservations, refund states, outbox backlog and gateway exceptions. Configure alerts for held reservations and Submitting refunds.

1. Checkout locks inventory and reserves the quantity. Expiry is configured in minutes. An unpaid reservation can be cancelled or expired. For open gateway orders the worker checks amount paid, currency and attempts before releasing stock. Ambiguous or authorized attempts stay held. Retry failed attempts on the same order. Late captures on already cancelled orders trigger refund review. Old reservations without an expiry from an earlier installation require manual review.
2. Payment stages use distinct order receipts. A paid deposit holds stock until fulfilment or cancellation. Proof, QC, delivery and payment states are independent. Dispatch requires full payment.
3. Paid pre-production cancellations request a full refund. Customers can also submit a reason after delivery. A manager approves or declines eligible requests. Approval queues a full reversal of each captured instalment. The worker looks for existing provider refunds and persists submission intent before sending a request. Processed reversals are recorded per charge. A failed reversal requires review and reapproval. Partial amounts are flagged for manual investigation.
4. If the gateway response is lost, automatic retries look up existing refunds without blindly submitting a second charge reversal. For a persistent Submitting state, compare order, receipt, gateway payment, amount, refund list and settlement records in the dashboard. Resolve externally with the provider if needed. Only a verified absent refund should be requeued by an authorized database operator with an audit record. Investigate orphan gateway orders after network timeouts using the receipt. Bank settlement, chargebacks and disputes remain external.

## 4. Communications and measurement

Set WHATSAPP_NUMBER or the shop setting for click-to-chat. No automatic WhatsApp delivery is implied. Set RESEND_API_KEY, EMAIL_FROM and SITE_URL for status emails through a verified sender. Alternatively set NOTIFICATION_URL and NOTIFICATION_SECRET for a trusted HTTPS relay accepting JSON with id, sale, event and email, bearer authorization and Idempotency-Key. Direct Resend configuration takes precedence. Deduplicate by event ID. The worker checks the last 24 hours of status changes, 100 events per run. Reconcile older unsent notifications manually. Confirm SPF, DKIM, delivery, bounce handling and privacy obligations.

GA4_ID, GTM_ID and META_PIXEL_ID are optional. No marketing scripts load before opt-in. Privacy choices can reset consent. A sandboxed frame receives a limited event list and no names, artwork, addresses or account email. Events cover page and product views, cart addition, checkout and paid orders visible in My orders within 24 hours. Purchase suppression is per browser and order. Analytics are best effort and cannot replace payment records. Test cookies, consent withdrawal, browser blocking and tag delivery in staging. Avoid duplicate tags between GTM and direct configuration.

## 5. Artwork safety and recovery

Images are limited to 5 MB, 64 pixels minimum per dimension, 12,000 maximum per dimension and 24 megapixels. JPEG and PNG signatures and decoding are checked. Single-page PDF preview uses PDF.js in the browser. A separate raster is validated on the server. Original PDF checks are limited to header, trailer and selected unsafe feature patterns. A client can supply a mismatched raster. Treat originals as untrusted. Do not automatically open or print files. Scan in an isolated environment and compare the original with the supplied preview before production. Use an approved malware scanning workflow before accepting untrusted public uploads. Configure maintenance to remove expired sessions, cart artwork after 30 days, unlinked artwork after one day and closed order artwork after 90 days. Reconcile orphan objects after failed transactions and set approved backup retention. Public media deletions do not purge existing CDN caches immediately.

Enable encrypted daily PostgreSQL backups and provider point-in-time recovery where available. Back up Auth configuration and all three Storage buckets separately, preserving object paths, hashes and timestamps. Public Storage metadata alone does not restore objects. Keep access restricted and test restores in isolation. Define recovery time and data loss targets with the owner.

For recovery, pause writes and maintenance, isolate the damaged project, restore to a separate instance, reapply missing migrations and verify role membership and sequences. Restore matched objects, compare hashes, verify user IDs and owner permissions, rotate secrets and revoke sessions. Keep mail and payments disabled until reconciling gateway events since the snapshot. Compare reservations, movements, charge receipts, invoices, refunds and sent mail keys. Rehearse sign-in, proof preview permissions, order and refund tests before switching traffic. Keep the previous project available for rollback until verification completes.
