const EmailTemplate = require('../models/EmailTemplate');

const DEFAULTS = {
  companyName: '',
  senderName: '',
  senderTitle: '',
  phone: '',
  website: '',
  signOff: 'Best regards',
  footerNote: '',
};

const EDITABLE_FIELDS = ['companyName', 'senderName', 'senderTitle', 'phone', 'website', 'signOff', 'footerNote'];

// Returns the user's saved template, or sensible defaults if they haven't
// configured one yet (still renders a clean professional layout either way).
async function getTemplate(userId) {
  const doc = await EmailTemplate.findOne({ user: userId });
  return doc ? doc.toObject() : { ...DEFAULTS };
}

// Upsert — saved once, stays saved until the user changes it again.
async function saveTemplate(userId, data) {
  const update = {};
  for (const key of EDITABLE_FIELDS) {
    if (data[key] !== undefined) update[key] = String(data[key]).trim();
  }
  const doc = await EmailTemplate.findOneAndUpdate(
    { user: userId },
    { $set: update, $setOnInsert: { user: userId } },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );
  return doc.toObject();
}

function textToHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\n/g, '<br>');
}

function escapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Renders the plain-text `body` into a consistent, professional structure:
// message body, then a signature block, then an optional footer note.
// Applied identically whether the body came from auto-send, AI, or manual
// typing — that consistency is the whole point.
function render({ template, bodyText, fallbackSenderName }) {
  const t = { ...DEFAULTS, ...template };
  const senderName = t.senderName || fallbackSenderName || '';
  const roleLine = [t.senderTitle, t.companyName].filter(Boolean).join(' · ');
  const contactLine = [t.phone, t.website].filter(Boolean).join('  |  ');
  const signOff = t.signOff || 'Best regards';

  const signatureLines = [`${signOff},`, senderName, roleLine, contactLine].filter(Boolean);
  const text = [bodyText || '', '', ...signatureLines, ...(t.footerNote ? ['', t.footerNote] : [])]
    .join('\n')
    .trim();

  const html = `
  <div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;color:#1f2937;">
    <div style="font-size:15px;line-height:1.6;">${textToHtml(bodyText)}</div>
    <div style="margin-top:22px;padding-top:16px;border-top:1px solid #e5e7eb;">
      <p style="margin:0;font-size:14px;color:#111827;">${escapeHtml(signOff)},</p>
      ${senderName ? `<p style="margin:2px 0 0;font-size:14px;font-weight:bold;color:#111827;">${escapeHtml(senderName)}</p>` : ''}
      ${roleLine ? `<p style="margin:0;font-size:13px;color:#4b5563;">${escapeHtml(roleLine)}</p>` : ''}
      ${contactLine ? `<p style="margin:4px 0 0;font-size:12px;color:#6b7280;">${escapeHtml(contactLine)}</p>` : ''}
    </div>
    ${t.footerNote ? `<p style="margin-top:16px;font-size:11px;color:#9ca3af;">${escapeHtml(t.footerNote)}</p>` : ''}
  </div>`;

  return { html, text };
}

module.exports = { getTemplate, saveTemplate, render, DEFAULTS };
