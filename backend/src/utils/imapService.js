const imaps = require('imap-simple');
const { simpleParser } = require('mailparser');
const Email = require('../models/Email');
const Lead = require('../models/Lead');
const DeletedMessage = require('../models/DeletedMessage');
const emailService = require('./emailService');
const notificationService = require('./notificationService');

// ---------------------------------------------------------------------------
// Inbox watcher (Gmail IMAP). Reuses the same EMAIL_USER/EMAIL_PASS app
// password already configured for SMTP sending — no separate setup needed.
//
// Real-time path: one long-lived IMAP connection stays open and IDLEs.
// Gmail pushes a 'mail' event the instant new mail lands in INBOX, so a
// lead's reply is fetched and saved within a second or two — no waiting on
// a poll interval. If that connection ever drops, it reconnects automatically.
//
// A slower interval poll (open a fresh connection, check, close) runs
// alongside it purely as a safety net in case a push notification is ever
// missed, and the manual "Sync Inbox" button runs a full mailbox scan to
// backfill replies that arrived before this feature existed.
// ---------------------------------------------------------------------------

const POLL_MIN = Number(process.env.EMAIL_INBOX_POLL_MIN || 5);
const RECONNECT_DELAY_MS = 15000;

let persistentConnection = null;
let reconnectTimer = null;

function stripAngleBrackets(id) {
  return String(id || '').trim();
}

// Common automated/bulk sender patterns (newsletters, notifications, bounces).
// Cold emails from these are skipped when the sender isn't already a known
// lead, so the CRM doesn't fill up with "leads" for spam/marketing mail.
const BULK_LOCAL_PART_RE = /^(no-?reply|no-?response|do-?not-?reply|notifications?|newsletters?|mailer-daemon|postmaster|bounces?|alerts?|automated|digest)$/i;

function isLikelyBulkSender(fromAddress, parsed) {
  const localPart = fromAddress.split('@')[0] || '';
  if (BULK_LOCAL_PART_RE.test(localPart)) return true;
  if (parsed.headers?.get('list-unsubscribe')) return true; // RFC 2369 — near-universal on bulk mail
  const precedence = parsed.headers?.get('precedence');
  if (precedence === 'bulk' || precedence === 'list') return true;
  return false;
}

// Whichever user currently owns the most leads is treated as the account
// this shared Gmail inbox belongs to — used to attach auto-created leads
// for genuine cold inbound emails (sender we never contacted, but isn't bulk mail).
async function resolveOwnerUserId() {
  const agg = await Lead.aggregate([
    { $match: { user: { $ne: null } } },
    { $group: { _id: '$user', count: { $sum: 1 } } },
    { $sort: { count: -1 } },
    { $limit: 1 },
  ]);
  return agg[0]?._id || null;
}

function imapConfig() {
  return {
    imap: {
      user: process.env.EMAIL_USER,
      password: process.env.EMAIL_PASS.replace(/\s+/g, ''),
      host: 'imap.gmail.com',
      port: 993,
      tls: true,
      authTimeout: 15000,
      tlsOptions: { rejectUnauthorized: false },
    },
  };
}

// Fetch + save messages matching `criteria` on an already-open connection.
// Shared by the real-time push handler, the fallback poll, and manual sync.
async function processMessages(connection, criteria, { markSeen }) {
  let added = 0;
  const results = await connection.search(criteria, { bodies: [''], markSeen });

  for (const item of results) {
    try {
      const raw = item.parts.find((p) => p.which === '')?.body;
      if (!raw) continue;

      const parsed = await simpleParser(raw);
      const fromAddress = parsed.from?.value?.[0]?.address?.toLowerCase();
      const messageId = stripAngleBrackets(parsed.messageId);

      if (!fromAddress || fromAddress === process.env.EMAIL_USER.toLowerCase()) continue;
      if (!messageId) continue;

      // Skip if we've already stored this message (de-dup across pushes/polls/backfills)
      const existing = await Email.findOne({ gmailMessageId: messageId });
      if (existing) continue;

      // Skip if the user deleted this message from the app before — don't let a
      // sync bring back something they explicitly removed
      const tombstoned = await DeletedMessage.findOne({ gmailMessageId: messageId });
      if (tombstoned) continue;

      // Match the sender to any lead(s) with this email address
      let leads = await Lead.find({ email: new RegExp(`^${fromAddress}$`, 'i') });

      if (leads.length === 0) {
        // Not a reply to anything we sent — but a genuine cold inbound email
        // (not bulk/automated mail) still deserves to show up, so auto-create
        // a minimal lead for the sender instead of silently dropping it.
        if (isLikelyBulkSender(fromAddress, parsed)) continue;

        const ownerUserId = await resolveOwnerUserId();
        if (!ownerUserId) continue; // no users in the system to attach it to

        const displayName = parsed.from?.value?.[0]?.name?.trim();
        const newLead = await Lead.create({
          user: ownerUserId,
          name: displayName || fromAddress,
          type: 'Inbound Contact',
          site: 'N/A',
          location: 'Unknown',
          email: fromAddress,
          emailIsReal: true,
          isInLeads: true,
          emailStatus: 'replied',
          pipelineStage: 'New Lead',
          activityLog: [{
            action: 'inbound_email',
            note: `Received an unsolicited email from ${fromAddress} — not a lead we'd previously contacted`,
            at: parsed.date || new Date(),
          }],
        });
        leads = [newLead];
      }

      // Resolve threading: Gmail sets In-Reply-To to the Message-ID we sent
      const inReplyToHeader = stripAngleBrackets(
        parsed.inReplyTo || parsed.references?.[parsed.references.length - 1]
      );
      const originalEmail = inReplyToHeader
        ? await Email.findOne({ gmailMessageId: inReplyToHeader })
        : null;

      for (const lead of leads) {
        const email = await Email.create({
          user: lead.user,
          lead: lead._id,
          type: 'received',
          subject: parsed.subject || '(no subject)',
          body: parsed.text || parsed.html || '',
          from: fromAddress,
          to: process.env.EMAIL_USER,
          timestamp: parsed.date || new Date(),
          gmailMessageId: messageId,
          inReplyTo: originalEmail?._id || null,
        });
        added += 1;

        await Lead.findByIdAndUpdate(lead._id, {
          emailStatus: 'replied',
          $push: {
            activityLog: {
              action: 'reply_received',
              note: `Received reply from ${fromAddress} about: ${email.subject}`,
              at: email.timestamp,
            },
          },
        });

        await notificationService.notify(
          lead.user,
          'reply',
          `New reply from ${lead.name}: "${email.subject}"`,
          { leadId: lead._id, emailId: email._id }
        );
      }
    } catch (itemErr) {
      console.warn('⚠️  IMAP: failed to process one message:', itemErr.message);
    }
  }

  return added;
}

// One-off scan using a fresh short-lived connection.
// `full: true` scans the *entire* mailbox (not just unseen mail) so replies a
// lead sent before this feature existed — already read, sitting in the inbox —
// get imported too. Used by the manual "Sync Inbox" button and as a periodic
// safety-net fallback behind the real-time push connection.
async function checkInbox({ full = false } = {}) {
  if (!emailService.isConfigured()) return { added: 0 };

  let connection;
  let added = 0;
  try {
    connection = await imaps.connect(imapConfig());
    await connection.openBox('INBOX');
    added = await processMessages(connection, [full ? 'ALL' : 'UNSEEN'], { markSeen: !full });
  } catch (err) {
    console.warn('⚠️  IMAP inbox check failed:', err.message);
  } finally {
    if (connection) connection.end();
  }

  if (added > 0) console.log(`📬 IMAP: ${added} new reply email(s) saved`);
  return { added };
}

// Open one connection and keep it IDLE-ing so Gmail can push new-mail
// notifications to us in real time. Reconnects automatically if it drops.
async function connectLive() {
  if (!emailService.isConfigured()) return;

  try {
    const connection = await imaps.connect(imapConfig());
    await connection.openBox('INBOX');
    persistentConnection = connection;
    console.log('📬 IMAP live connection established — new replies save instantly.');

    connection.on('mail', async () => {
      try {
        const added = await processMessages(connection, ['UNSEEN'], { markSeen: true });
        if (added > 0) console.log(`📬 IMAP (real-time): ${added} new reply email(s) saved`);
      } catch (err) {
        console.warn('⚠️  IMAP real-time processing error:', err.message);
      }
    });

    connection.on('error', (err) => {
      console.warn('⚠️  IMAP live connection error:', err.message);
    });

    connection.on('close', () => {
      if (persistentConnection === connection) persistentConnection = null;
      console.warn(`📬 IMAP live connection closed — reconnecting in ${RECONNECT_DELAY_MS / 1000}s...`);
      scheduleReconnect();
    });
  } catch (err) {
    console.warn('⚠️  IMAP live connection failed to establish:', err.message);
    scheduleReconnect();
  }
}

function scheduleReconnect() {
  if (reconnectTimer) return;
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    connectLive();
  }, RECONNECT_DELAY_MS);
}

function start() {
  if (!emailService.isConfigured()) {
    console.log('📬 Inbox watcher idle — email not configured (set EMAIL_USER/EMAIL_PASS to enable).');
    return;
  }

  connectLive();

  console.log(`📬 Fallback inbox check every ${POLL_MIN} min (backup to the real-time connection).`);
  setInterval(() => checkInbox().catch((e) => console.warn('Inbox check error:', e.message)),
    POLL_MIN * 60 * 1000);
}

module.exports = { start, checkInbox };
