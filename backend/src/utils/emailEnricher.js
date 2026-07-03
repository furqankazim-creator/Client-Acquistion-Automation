const axios = require('axios');
const cheerio = require('cheerio');

// ---------------------------------------------------------------------------
// Email enrichment.
// Given a business website, try to find a REAL contact email by crawling the
// homepage and common contact pages. Returns a deliverable email or null.
// This is what makes auto-send actually work — instead of guessing info@...,
// we use the email the business really publishes.
// ---------------------------------------------------------------------------

const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;

// Emails / domains we never want to contact (images, tracking, CDNs, vendors,
// placeholders, developer-example addresses, etc.)
const BLOCKED_PATTERNS = [
  /\.(png|jpe?g|gif|webp|svg|css|js|json|xml|woff2?|ico)$/i,
  /^(no-?reply|noreply|donotreply|do-not-reply|mailer-daemon|postmaster|abuse|webmaster)@/i,
  /@(example|test|domain|yourdomain|email|yoursite|sample)\./i,
  /@(sentry|wixpress|wix|godaddy|squarespace|shopify|cloudflare|gstatic|googleapis|google-analytics|schema|w3|sentry-next|wordpress|weebly|jimdo)\./i,
  /\.(png|jpg|jpeg)@/i, // sprite/asset artifacts like foo.png@2x
];

// Common local-parts businesses publish as their contact address.
const CONTACT_PREFIXES = [
  'info', 'contact', 'hello', 'hi', 'sales', 'support', 'admin', 'office',
  'enquiry', 'enquiries', 'inquiry', 'inquiries', 'team', 'mail', 'booking',
  'bookings', 'reception', 'help', 'service', 'general',
];

// Free mail providers — legitimate for small businesses, but only trusted when
// they appear as a real mailto: link (not scraped from random page text).
const FREE_PROVIDERS = ['gmail.com', 'yahoo.com', 'outlook.com', 'hotmail.com', 'icloud.com', 'aol.com', 'proton.me', 'protonmail.com'];

function isUsable(email) {
  const e = String(email).toLowerCase();
  if (e.length < 6 || e.length > 100) return false;
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) return false;
  return !BLOCKED_PATTERNS.some((re) => re.test(e));
}

// Root host without the leading www.
function rootOf(host) {
  return String(host || '').toLowerCase().replace(/^www\./, '');
}

function domainOf(email) {
  return String(email).toLowerCase().split('@')[1] || '';
}

function localOf(email) {
  return String(email).toLowerCase().split('@')[0] || '';
}

function isFreeProvider(email) {
  return FREE_PROVIDERS.includes(domainOf(email));
}

// Does this email belong to the site's own domain (or a subdomain)?
function matchesSiteDomain(email, rootHost) {
  if (!rootHost) return false;
  const d = domainOf(email);
  return d === rootHost || d.endsWith('.' + rootHost);
}

// Score a candidate. Higher = more likely the real published contact email.
// `fromMailto` means it came from a clickable mailto: link (most trustworthy).
function scoreCandidate(email, rootHost, fromMailto) {
  let score = 0;
  if (fromMailto) score += 100;                       // published as a real link
  if (matchesSiteDomain(email, rootHost)) score += 60; // on their own domain
  if (CONTACT_PREFIXES.includes(localOf(email))) score += 25;
  if (isFreeProvider(email)) score += 5;
  // Penalize personal-looking addresses (first.last@) unless from mailto,
  // since those are often examples/authors scraped from text.
  if (!fromMailto && /^[a-z]+\.[a-z]+$/.test(localOf(email))) score -= 40;
  return score;
}

// Minimum score we require before trusting an email enough to auto-send.
// Anything below this returns null (better no email than a wrong/example one).
const MIN_CONFIDENCE = 60;

// Normalize a scraped site value into a fetchable URL.
function normalizeUrl(site) {
  if (!site || site === 'N/A') return null;
  let url = site.trim();
  if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
  try {
    return new URL(url);
  } catch {
    return null;
  }
}

// Fetch a page and return its HTML (or null on any failure).
async function fetchHtml(url) {
  try {
    const res = await axios.get(url, {
      timeout: 8000,
      maxRedirects: 3,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (compatible; ClientAcquisitionBot/1.0; +https://timeglobaltech.com/bot)',
        Accept: 'text/html,application/xhtml+xml',
      },
      // Some sites return huge pages; cap it.
      maxContentLength: 3 * 1024 * 1024,
      validateStatus: (s) => s >= 200 && s < 400,
    });
    return typeof res.data === 'string' ? res.data : null;
  } catch {
    return null;
  }
}

// Collect candidate emails from one page, tagging whether each came from a
// clickable mailto: link. Returns a Map<email, { fromMailto }>.
function collectFromPage(html, into) {
  if (!html) return into;
  const $ = cheerio.load(html);

  // 1. mailto: links — the most reliable, these are truly "published".
  $('a[href^="mailto:"]').each((_, el) => {
    const href = $(el).attr('href') || '';
    const addr = href.replace(/^mailto:/i, '').split('?')[0].trim().toLowerCase();
    if (addr && isUsable(addr)) into.set(addr, { fromMailto: true });
  });

  // 2. Plain-text emails (obfuscation-free) — lower trust, used as a fallback.
  const text = $('body').text() || '';
  (text.match(EMAIL_REGEX) || []).forEach((m) => {
    const addr = m.trim().toLowerCase();
    if (isUsable(addr) && !into.has(addr)) into.set(addr, { fromMailto: false });
  });

  return into;
}

// Main entry: find the best real, published email for a business website.
// Returns the email string, or null when we're not confident enough.
async function findEmail(site) {
  const parsed = normalizeUrl(site);
  if (!parsed) return null;

  const rootHost = rootOf(parsed.host);
  const base = `${parsed.protocol}//${parsed.host}`;
  const pages = [base, `${base}/contact`, `${base}/contact-us`, `${base}/about`];

  const candidates = new Map(); // email -> { fromMailto }
  for (const url of pages) {
    const html = await fetchHtml(url);
    collectFromPage(html, candidates);
    // Stop early once we already have a strong (mailto or domain-matching) hit.
    const hasStrong = [...candidates].some(
      ([email, meta]) => meta.fromMailto || matchesSiteDomain(email, rootHost)
    );
    if (hasStrong) break;
  }

  if (candidates.size === 0) return null;

  // Rank every candidate and keep the best one above the confidence threshold.
  let best = null;
  let bestScore = -Infinity;
  for (const [email, meta] of candidates) {
    const s = scoreCandidate(email, rootHost, meta.fromMailto);
    if (s > bestScore) {
      bestScore = s;
      best = email;
    }
  }

  return bestScore >= MIN_CONFIDENCE ? best : null;
}

module.exports = { findEmail };
