const Audit = require('../models/Audit');
const aiProvider = require('./aiProvider');

// ---------------------------------------------------------------------------
// Shared AI outreach-email composer.
// Used by the manual Outreach page, the auto initial-send after scraping,
// and the auto follow-up scheduler — so every email is written consistently.
// ---------------------------------------------------------------------------

// Build a short audit summary string for a lead (or a graceful fallback).
async function getAuditInfo(lead) {
  const audit = await Audit.findOne({ user: lead.user, lead: lead._id });
  if (!audit) return { audit: null, info: 'No website audit available yet.' };
  return {
    audit,
    info:
      `Website audit scores — Speed: ${audit.speed}/100, SEO: ${audit.seo}/100, ` +
      `Mobile: ${audit.mobile}/100, Security: ${audit.security}/100.\n` +
      `Top issues: ${(audit.issues || []).slice(0, 3).join('; ')}.`,
  };
}

// Deterministic fallback email so composing NEVER hard-fails when AI providers
// are rate-limited (429) or down. Uses the lead + audit data for personalization.
function buildFallbackInitial(lead, audit) {
  const firstIssue = audit && audit.issues && audit.issues[0]
    ? audit.issues[0].replace(/\.$/, '')
    : 'a few things on your website that are likely costing you customers';
  const scoreLine = audit
    ? `We ran a quick audit of ${lead.site} and a couple of areas stood out — for example, ${firstIssue.toLowerCase()}.`
    : `I took a look at ${lead.site} and spotted a few quick wins that could bring you more customers.`;

  const subject = `Quick idea for ${lead.name}`;
  const body =
`Hi ${lead.name} team,

${scoreLine}

I help businesses like yours turn their website into a steady source of new customers — usually with small, high-impact fixes rather than a full rebuild.

Would you be open to a quick 15-minute call this week? I can walk you through exactly what I found, no obligation.`;

  return { subject, body };
}

// Compose the FIRST outreach email — returns { subject, body }.
// Falls back to a personalized template if the AI provider is unavailable.
async function composeInitial(lead, stage = 'First touch — cold, never contacted') {
  const { audit, info } = await getAuditInfo(lead);

  try {
    const prompt = `You are an expert cold outreach copywriter. Write a personalized cold outreach email for this prospect:

Business: ${lead.name}
Type: ${lead.type}
Location: ${lead.location}
Website: ${lead.site}
${info}
Outreach stage: ${stage}

Rules:
- Keep it under 120 words
- Be specific to their business type and website issues
- No generic filler — every sentence must earn its place
- End with a soft CTA (15-min call or quick question)
- Do NOT use subject line — body only
- Do NOT add a sign-off, closing salutation, or signature (no "Best regards", no name) — that is added automatically by the app. End right after your last sentence.
- Sound human, not like a robot

Write only the email body:`;

    const body = await aiProvider.chat({
      systemPrompt: 'You are an expert cold email copywriter. Write concise, personalized outreach emails.',
      messages: [{ role: 'user', text: prompt }],
    });

    const subjectPrompt = `Write a short, compelling cold email subject line (under 10 words) for this business: ${lead.name} (${lead.type}). No quotes. Just the subject line.`;
    const subject = await aiProvider.chat({
      systemPrompt: 'Write cold email subject lines.',
      messages: [{ role: 'user', text: subjectPrompt }],
    });

    return { subject: subject.trim(), body: body.trim() };
  } catch (err) {
    console.warn('⚠️  AI email compose failed, using fallback template:', err.message);
    return buildFallbackInitial(lead, audit);
  }
}

// Deterministic follow-up fallback for when AI is unavailable.
function buildFallbackFollowUp(lead) {
  const body =
`Hi ${lead.name} team,

Just floating my earlier note back to the top of your inbox — I know things get busy.

I still think there are a couple of quick wins on ${lead.site} that could bring in more customers, and I'd be happy to share them.

Worth a quick 15-minute chat this week?`;
  return { subject: `Following up — ${lead.name}`, body };
}

// Compose a FOLLOW-UP email — returns { subject, body }.
// Falls back to a template if the AI provider is unavailable.
async function composeFollowUp(lead) {
  const { audit } = await getAuditInfo(lead);
  const auditInfo = audit
    ? `Their website audit found — Speed: ${audit.speed}/100, SEO: ${audit.seo}/100, Mobile: ${audit.mobile}/100. Top issue: ${(audit.issues || [])[0] || 'performance improvements'}.`
    : '';

  try {
    const prompt = `Write a SHORT, friendly follow-up cold email to a prospect who did NOT reply to a first email a couple of days ago.

Business: ${lead.name}
Type: ${lead.type}
Website: ${lead.site}
${auditInfo}

Rules:
- Under 80 words
- Reference the earlier email lightly, no guilt-tripping
- Add one new small piece of value or curiosity
- End with a soft CTA (quick 15-min call)
- Body only, no subject line, sound human
- Do NOT add a sign-off, closing salutation, or signature (no "Best", no name) — that is added automatically by the app. End right after your last sentence.

Write only the email body:`;

    const body = await aiProvider.chat({
      systemPrompt: 'You are an expert cold email copywriter. Write concise, human follow-up emails.',
      messages: [{ role: 'user', text: prompt }],
    });

    return { subject: `Following up — ${lead.name}`, body: body.trim() };
  } catch (err) {
    console.warn('⚠️  AI follow-up compose failed, using fallback template:', err.message);
    return buildFallbackFollowUp(lead);
  }
}

// Deterministic reply fallback for when AI is unavailable.
function buildFallbackReply(lead) {
  return `Hi there,

Thanks so much for getting back to me${lead?.name ? ` about ${lead.name}` : ''} — really appreciate you taking the time.

Happy to answer any questions, or if it's easier, we could hop on a quick 15-minute call this week?`;
}

// Compose a REPLY to an email we received — analyzes what the sender wrote
// and writes a contextual reply. Returns { body }.
async function composeReply(lead, receivedEmail) {
  try {
    const prompt = `You are replying to an email you received from a prospect/client. Read what they wrote carefully and write a thoughtful, specific reply that directly addresses it.

Business: ${lead?.name || 'the recipient'}
Their email subject: ${receivedEmail.subject}
Their email body:
"""
${receivedEmail.body}
"""

Rules:
- Directly reference and respond to specifics from their email — no generic filler
- Answer any question they asked; acknowledge any concern or objection they raised
- Keep it under 120 words
- Friendly, professional, human tone — not robotic
- End with a clear next step (answer given, or propose a quick 15-min call)
- Do NOT include a subject line — body only
- Do NOT add a sign-off, closing salutation, or signature (no "Best regards", no name) — that is added automatically by the app. End right after your last sentence.

Write only the reply email body:`;

    const body = await aiProvider.chat({
      systemPrompt: 'You are an expert at writing thoughtful, context-aware email replies to prospects and clients.',
      messages: [{ role: 'user', text: prompt }],
    });

    return { body: body.trim() };
  } catch (err) {
    console.warn('⚠️  AI reply compose failed, using fallback template:', err.message);
    return { body: buildFallbackReply(lead) };
  }
}

// Escape text for safe inclusion in HTML.
function escapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Build a nicely formatted HTML audit-report block to append to an outreach
// email. Returns '' when there is no audit (so it's safe to always call).
function buildAuditReportHtml(audit) {
  if (!audit) return '';

  const overall = Math.round(
    ((audit.speed || 0) + (audit.seo || 0) + (audit.mobile || 0) + (audit.security || 0)) / 4
  );
  const color = (v) => (v >= 80 ? '#16a34a' : v >= 60 ? '#ca8a04' : '#dc2626');
  const row = (label, val) => `
      <tr>
        <td style="padding:8px 14px;font:14px Arial,sans-serif;color:#374151;border-bottom:1px solid #eee;">${label}</td>
        <td style="padding:8px 14px;font:bold 14px Arial,sans-serif;color:${color(val)};border-bottom:1px solid #eee;text-align:right;">${val}/100</td>
      </tr>`;

  const list = (arr) =>
    (arr || [])
      .slice(0, 5)
      .map((x) => `<li style="margin:5px 0;color:#374151;font:14px Arial,sans-serif;">${escapeHtml(x)}</li>`)
      .join('');

  const issues = list(audit.issues);
  const recs = list(audit.recommendations);

  return `
  <div style="margin-top:26px;padding-top:18px;border-top:2px solid #e5e7eb;font-family:Arial,sans-serif;">
    <h3 style="margin:0 0 4px;color:#111827;">📊 Free Website Audit — ${escapeHtml(audit.site)}</h3>
    <p style="margin:0 0 14px;color:#6b7280;font-size:14px;">Overall score: <strong style="color:${color(overall)};">${overall}/100</strong></p>
    <table style="border-collapse:collapse;width:100%;max-width:420px;background:#f9fafb;border-radius:8px;overflow:hidden;">
      ${row('⚡ Speed', audit.speed)}
      ${row('🔍 SEO', audit.seo)}
      ${row('📱 Mobile', audit.mobile)}
      ${row('🔒 Security', audit.security)}
    </table>
    ${issues ? `<h4 style="margin:18px 0 6px;color:#111827;">Issues we found</h4><ul style="margin:0;padding-left:20px;">${issues}</ul>` : ''}
    ${recs ? `<h4 style="margin:18px 0 6px;color:#111827;">How we'd fix them</h4><ul style="margin:0;padding-left:20px;">${recs}</ul>` : ''}
  </div>`;
}

module.exports = { composeInitial, composeFollowUp, composeReply, getAuditInfo, buildAuditReportHtml };
