# Improvement & Roadmap — Client Acquisition Automation

This document explains **how the system works today**, and **where and how it can be
made better**. Use it as a roadmap — nothing here is required all at once; pick what
delivers the most value first.

---

## 1. Current workflow (end-to-end)

```
┌─────────────┐   ┌──────────────┐   ┌───────────────┐   ┌──────────────────┐
│  1. SCRAPE  │──▶│  2. SCORE &  │──▶│  3. AI AUDIT  │──▶│ 4. EMAIL ENRICH  │
│  (SerpApi)  │   │     SAVE      │   │ (Groq/OpenAI) │   │ (crawl website)  │
└─────────────┘   └──────────────┘   └───────────────┘   └──────────────────┘
                                                                   │
        ┌──────────────────────────────────────────────────────────┘
        ▼
┌────────────────────┐   ┌──────────────────────┐   ┌───────────────────┐
│ 5. AUTO SEND EMAIL │──▶│ 6. AUTO FOLLOW-UP    │──▶│  7. CRM / PIPELINE │
│  (Gmail SMTP)      │   │  (after N days)      │   │  (track & manage)  │
│  + audit report    │   │                      │   │                    │
└────────────────────┘   └──────────────────────┘   └───────────────────┘
```

**Step by step:**

1. **Scrape** — user searches a business type + location; SerpApi returns real Google
   Maps businesses (name, phone, website, rating, reviews).
2. **Score & save** — each lead scored from rating + reviews, tagged Hot/Warm/Cold,
   deduplicated, saved to MongoDB.
3. **AI audit** — background job audits each website (speed/SEO/mobile/security +
   issues + recommendations). Falls back to a template if AI is rate-limited.
4. **Email enrichment** — crawls the real website to find the genuine published email;
   never invents `info@...`. No email found → lead is kept but **not emailed**.
5. **Auto-send** — sends a personalized AI email **with the audit report attached**,
   only to leads with a real email.
6. **Auto follow-up** — if no reply after `FOLLOWUP_DELAY_DAYS`, a follow-up is sent
   automatically (real-email leads only).
7. **CRM/Pipeline** — every action logged; pipeline stage advances; visible in
   Leads/CRM/Calendar.

**What's solid today:** real scraping, AI audits with fallback, authentic-email-only
sending, audit report inside emails, automatic follow-ups, graceful degradation when
AI/email is unavailable.

---

## 2. Known limitations (honest list)

| Area | Limitation | Impact |
|------|-----------|--------|
| Email coverage | Many small businesses don't publish an email → skipped | Fewer contactable leads |
| Channel | Only email; phone numbers are scraped but unused | Missing WhatsApp/SMS reach |
| Deliverability | Sending from a single Gmail (≈500/day cap, spam risk) | Won't scale; can hit spam |
| AI quota | Free Groq/Gemini daily token limits | Auto-runs can exhaust quota |
| Reply handling | Replies not detected; status not auto-updated | Manual pipeline updates |
| Tracking | No open/click tracking | Can't measure engagement |
| Scheduling | Scraping is manual, not scheduled | No continuous lead flow |
| Security | n8n webhook endpoint is unauthenticated | Minor risk if exposed |

---

## 3. Improvement opportunities (by area)

### A. Reach more leads — add WhatsApp / SMS
Phone numbers are already scraped but unused. Add a second outreach channel the same
way email was added (direct from backend, **n8n not required**).

- **WhatsApp**: Twilio WhatsApp or WhatsApp Cloud API (official; needs approved
  templates for cold outreach). Free/unofficial `whatsapp-web.js` exists but risks a
  ban — not for bulk.
- **SMS**: Twilio SMS, or a local Pakistani bulk-SMS gateway (cheaper for +92 numbers).
- **Prereq**: normalize numbers to E.164 (`+92…`), skip `N/A`, and add a
  `phoneIsReal` flag mirroring `emailIsReal`.

### B. Better email deliverability (scale beyond Gmail)
- Move from Gmail SMTP to a transactional provider (**Resend / SendGrid / Amazon SES**)
  with a **verified sending domain + SPF/DKIM/DMARC** — far better inbox placement and
  higher limits.
- Add **rate limiting / daily send caps per domain** and randomized delays to avoid
  spam flags.
- Warm up the domain gradually.

### C. Higher email-find rate (enrichment)
- Add an **optional paid fallback** (Hunter.io / Apollo / Snov.io) when website crawl
  finds nothing — dramatically increases contactable leads.
- Crawl more pages (`/team`, `/impressum`, footer) and decode simple email
  obfuscation (`name [at] site [dot] com`).
- **Verify emails** before sending (MX/SMTP check or ZeroBounce) to cut bounces.

### D. Reply detection & auto pipeline updates
- Poll the Gmail inbox (IMAP or Gmail API) for replies; when a lead replies:
  set `emailStatus: 'replied'`, **stop the follow-up sequence**, move pipeline to
  "Discovery", and notify the user.
- This closes the loop and prevents emailing people who already answered.

### E. Open / click tracking & analytics
- Add a tracking pixel + link redirects to measure opens/clicks per lead.
- Real campaign stats (sent / opened / replied / meetings) on the Outreach page
  (currently mocked numbers).

### F. Smarter follow-up sequences
- Multi-step cadence (Day 2, Day 5, Day 10) instead of a single follow-up.
- Stop-on-reply, stop-on-unsubscribe, and per-lead "next action" scheduling.
- A/B test subject lines and track which convert.

### G. Scheduled / continuous scraping
- Cron job for saved searches so new leads flow in daily automatically
  (e.g. "dentists in Lahore" every morning).
- De-dupe against existing leads across runs.

### H. AI cost & reliability
- Cache audits (already partly done) and **cap audits per scrape** (e.g. max 15) so a
  single run doesn't exhaust the daily token quota.
- Add a paid key (OpenAI) as a reliable tier; keep Groq/Gemini as free fallback.
- Batch/queue AI jobs instead of firing all at once.

### I. Compliance & safety
- **Unsubscribe link** + suppression list (legally important for cold email/CAN-SPAM/GDPR).
- Honor opt-outs across email and WhatsApp/SMS.
- Rate-limit and log all outbound messages.

### J. Product / UX
- Bulk actions: select many leads → send campaign at once.
- Editable email/WhatsApp templates per business type.
- Real dashboard KPIs wired to live data (some views still use mock data).
- Secure the n8n webhook (`/api/scraper/update-lead`) with a shared secret header.

### K. Infrastructure / scaling
- Move background jobs (audit, enrich, send) to a **proper job queue** (BullMQ + Redis)
  instead of fire-and-forget `setInterval` — survives restarts, retries, and scales.
- Add logging/monitoring (error tracking) and pagination on the leads API.

---

## 4. Suggested priority order

Ordered by **value vs. effort** — do top-down:

1. **Cap audits per scrape + add OpenAI fallback** — stops the daily "AI failed" pain. (small)
2. **Email verification before send** — fewer bounces, protects sender reputation. (small)
3. **Reply detection (Gmail API)** — stop chasing people who already replied. (medium)
4. **WhatsApp/SMS channel (Twilio)** — use the phone numbers you already have. (medium)
5. **Move to Resend/SES + verified domain** — real deliverability & scale. (medium)
6. **Paid enrichment fallback (Hunter/Apollo)** — many more contactable leads. (medium)
7. **Scheduled scraping** — continuous lead flow. (medium)
8. **Job queue (BullMQ/Redis)** — reliability at scale. (larger)
9. **Open/click tracking + real analytics** — measure and optimize. (larger)
10. **Compliance (unsubscribe/suppression)** — before high volume. (medium, but do early if sending a lot)

---

## 5. Do we need n8n?

**No — n8n is optional.** Everything (email, follow-ups, and future WhatsApp/SMS) runs
directly from the Node backend via APIs, which is simpler to maintain and debug.

- Use **direct backend integration** (recommended) for full control and one codebase.
- Use **n8n** only if you want a visual, drag-and-drop workflow you can edit without
  touching code, or to connect many third-party apps quickly.

Both can coexist, but for this project direct integration is the cleaner path.

---

*Living document — update as features land.*
