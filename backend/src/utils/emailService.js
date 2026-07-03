const nodemailer = require('nodemailer');

// ---------------------------------------------------------------------------
// Email sending layer (Gmail SMTP via nodemailer).
// Configure in backend/.env:
//   EMAIL_USER=you@gmail.com
//   EMAIL_PASS=<16-char Gmail App Password>   (NOT your normal password)
//   EMAIL_FROM_NAME=Your Company
// ---------------------------------------------------------------------------

let transporter = null;

// Returns true only when a usable Gmail app password is configured.
function isConfigured() {
  const user = process.env.EMAIL_USER;
  const pass = process.env.EMAIL_PASS;
  return Boolean(user && pass && !pass.includes('your_gmail_app_password'));
}

// Lazily build (and cache) the nodemailer transport.
function getTransporter() {
  if (transporter) return transporter;
  if (!isConfigured()) {
    const err = new Error(
      'Email is not configured. Set EMAIL_USER and EMAIL_PASS (Gmail App Password) in backend/.env'
    );
    err.status = 503;
    throw err;
  }
  transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.EMAIL_USER,
      // App passwords are often shown with spaces — strip them to be safe.
      pass: process.env.EMAIL_PASS.replace(/\s+/g, ''),
    },
  });
  return transporter;
}

// Convert a plain-text email body into simple HTML (preserve line breaks).
function textToHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\n/g, '<br>');
}

// Send an email. `body` is treated as plain text and auto-wrapped in HTML
// unless `html` is provided explicitly. `extraHtml` (e.g. an audit report block)
// is appended below the body in the HTML version.
async function sendEmail({ to, subject, body, html, extraHtml }) {
  if (!to) throw new Error('Recipient email (to) is required');

  const tx = getTransporter();
  const fromName = process.env.EMAIL_FROM_NAME || 'Client Acquisition';
  const from = `"${fromName}" <${process.env.EMAIL_USER}>`;

  const baseHtml = html || textToHtml(body);
  const finalHtml = extraHtml ? `${baseHtml}${extraHtml}` : baseHtml;

  const info = await tx.sendMail({
    from,
    to,
    subject: subject || '(no subject)',
    text: body || '',
    html: finalHtml,
  });

  return { messageId: info.messageId, accepted: info.accepted, rejected: info.rejected };
}

// Verify SMTP credentials without sending (used at boot for a friendly log).
async function verify() {
  if (!isConfigured()) return false;
  try {
    await getTransporter().verify();
    return true;
  } catch (err) {
    console.warn('✉️  Email transport verify failed:', err.message);
    return false;
  }
}

module.exports = { sendEmail, isConfigured, verify };
