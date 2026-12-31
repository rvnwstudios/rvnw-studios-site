# Lead Pipeline Hardening — Design

Date: 2026-12-30
Status: **Draft for Marcos's review.** Nothing here is built. Implementation needs Marcos's approval, then a mini-security review before release, with Codex or a fresh session as the final gate.

## Why

The Phase 00 audit verified that `/api/inquiry` validates well and filters bots in layers, but it can still lose or duplicate leads, and it can be used to send email to strangers:

- No rate limiting. Any submission that passes the bot checks sends a confirmation email to whatever address it names.
- No idempotency or dedupe. A double click or a retry after an error creates a second row and a second pair of emails.
- The database insert is best effort. If it fails and email then fails, the lead exists only in function logs.
- If the internal email succeeds but the confirmation fails, the visitor sees an error and resubmits, though Marcos already has the lead.
- Cal.com bookings create no lead record and carry no attribution.
- Nothing reaches the CRM. Marcos decided on 2026-12-30 that website leads go to the Notion **Clients** database.
- Function logs record name, email and phone; `rejected_inquiries` keeps full raw payloads indefinitely.

## Goals

1. No silent loss: every accepted submission ends up in Neon or in Marcos's inbox, and failures raise an alert.
2. One submission becomes one lead, whatever the clicks or retries.
3. The form can't be used to email arbitrary people at volume.
4. Leads land in Notion Clients without manual copying.
5. Logs and stored rejects hold only what review needs.

Non-goals: a new CRM or database, paid infrastructure, changes to the visible form beyond an idempotency key and a rate-limit message.

## Design

### 1. Durable intake and idempotency
- The form creates `idempotencyKey = crypto.randomUUID()` on mount and sends it with the payload.
- `inquiries` gains: `idempotency_key text unique`, `delivery_status text` (`pending`, `notified`, `failed`), `notified_at`, `confirmation_sent_at`, `notion_page_id`, `notion_synced_at`, `attempts int`, `last_error text`. Migration `004_inquiry_delivery.sql`, run on a Neon branch first.
- Insert first with `on conflict (idempotency_key) do nothing`. A repeat key returns success without sending anything again.

### 2. Rate limits and dedupe (no new service)
- Count recent rows in Neon: at most 5 submissions per IP per hour and 3 per email per 24 hours. Over the limit, respond 429 with "That's a few in a row. Email hello@rvnwstudios.com and Marcos will pick it up."
- Store only a salted hash of the IP, never the raw address.
- Same email plus the same normalized project details within 24 hours counts as a duplicate: keep one row and send nothing new.
- Send at most one confirmation email per address per 24 hours.

### 3. Delivery order and response
- Send the internal notification first, then the confirmation.
- The response succeeds when the row persisted **or** the internal email was accepted. A confirmation failure no longer returns an error to the visitor; the row records it.

### 4. Notion Clients sync
- Server-side `fetch` to the Notion API; no SDK, so no new dependency. Env: `NOTION_TOKEN` and `NOTION_CLIENTS_DATA_SOURCE_ID`, set in Netlify, server-only, never in client code or the repo.
- Look up an existing Clients row by Email. If one exists, update Last Contact and add the inquiry to the page body. Otherwise create a row with:
  - Name: company, or the person's name
  - Status Prospect, Lead Source Inbound
  - Email, Phone and Primary Contact
  - Industry mapped from the form's vertical
  - Next Step "Reply to website inquiry"
  - page body: project details and attribution
- **Proposed new Clients properties (needs approval):** Pipeline Stage (New, Qualified, Discovery booked, Proposal sent, Won, Lost, Not a fit), Service Interest (Brand, Web, Technology, Growth, Care), Budget Range (the form's ranges), Timeline (the form's options), Source Detail (page plus UTM text).
- The HubSpot note on the Notion RVNW page should be updated to match the decision. That's a Notion edit for Marcos to approve.

### 5. Retry and alerting
- A Netlify scheduled function runs every 15 minutes. It retries rows that are `pending` or unsynced with `attempts` under 5. After 5 attempts it marks the row `failed` and emails Marcos one alert that lists the row ids, not their contents.
- A daily summary goes out only if anything is pending or failed.

### 6. Cal.com bookings
- `POST /api/cal-webhook` verifies Cal.com's signature with `CAL_WEBHOOK_SECRET`. A `BOOKING_CREATED` event upserts the Clients row by email with Pipeline Stage "Discovery booked" and stores the booking in Neon.

### 7. Logging and retention
- Log the inquiry id and outcome only; no name, email or phone in console output.
- `rejected_inquiries` stores the reason and a redacted summary. A scheduled cleanup deletes rows older than 30 days.
- Update the privacy policy to name Neon, Resend, Notion, Cal.com and Cloudflare Turnstile as processors.

## Test plan

- Unit tests for idempotency, rate limits, dedupe and the Notion property mapping. A test runner such as Vitest is a dev dependency and needs approval.
- Integration tests against an isolated Neon branch, Resend's test recipients (`delivered@resend.dev`), and a Notion test target Marcos approves. No test may email a real prospect or write to the live Clients rows.
- Failure drills: database down, Resend down, Notion down, a duplicate key, and an over-limit IP. Each must end with the lead held somewhere and an alert sent where the design says so.

## Decisions for Marcos

1. Approve the five new Clients properties.
2. Approve a Netlify scheduled function for retries and cleanup.
3. Approve Vitest as a dev dependency.
4. Approve the rate-limit numbers (5 per IP per hour, 3 per email per day).
5. Choose the Notion test target for integration tests.
