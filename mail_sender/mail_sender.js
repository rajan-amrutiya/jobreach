/**
/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  Automated HR Email Outreach Sender
 *  Author : Rajan Amrutiya
 *  Usage  : node sendEmails.js [--dry-run] [--start=0] [--limit=50]
 *
 *  Flags:
 *    --dry-run       Print emails to console, do NOT send (safe to test)
 *    --start=N       Resume from record index N (0-based), skip already-sent
 *    --limit=N       Stop after sending N emails this session
 *
 *  Setup:
 *    1. Fill in .env.outreach with your Gmail App Password
 *    2. npm install nodemailer dotenv
 *    3. node sendEmails.js --dry-run       ← test first
 *    4. node sendEmails.js --limit=50      ← send first batch of 50
 * ─────────────────────────────────────────────────────────────────────────────
 */

require('dotenv').config({ path: './.env.outreach' });
const nodemailer = require('nodemailer');
const fs         = require('fs');
const path       = require('path');
const os         = require('os');

// ─── CLI Args ─────────────────────────────────────────────────────────────────
const args    = process.argv.slice(2);
const DRY_RUN = args.includes('--dry-run');
const START   = parseInt((args.find(a => a.startsWith('--start=')) || '--start=0').split('=')[1]);
const LIMIT   = parseInt((args.find(a => a.startsWith('--limit=')) || '--limit=99999').split('=')[1]);

// ─── Config ───────────────────────────────────────────────────────────────────
const DELAY_MS       = parseInt(process.env.DELAY_BETWEEN_EMAILS_MS || '8000');
const BATCH_SIZE     = parseInt(process.env.BATCH_SIZE             || '50');
const BATCH_PAUSE_MS = parseInt(process.env.BATCH_PAUSE_MS         || '120000');
const LOG_FILE       = process.env.LOG_FILE || './sendLog.json';

// ─── Load Data ────────────────────────────────────────────────────────────────
const emailList = JSON.parse(fs.readFileSync('./hremailOutreach.json', 'utf8'));

// ─── Load Email Template (UI-editable via emailTemplate.json) ─────────────────
const DEFAULT_SUBJECT = 'Application – Backend / Node.js / AWS Engineer | 3+ Years Experience';
const DEFAULT_BODY = `Hi Hiring Team,

I am writing to express my interest in any open ${process.env.TARGET_ROLE || 'engineering'} roles at your organization.

Here's a quick summary of my experience:

${process.env.EXPERIENCE_SUMMARY || '  • Please set EXPERIENCE_SUMMARY in your .env.outreach file'}

I've attached my resume for your review and would be happy to connect at your convenience.

Best regards,
${process.env.YOUR_NAME || 'Your Name'}
${process.env.YOUR_PHONE || ''}
${process.env.YOUR_EMAIL || ''}
${process.env.YOUR_WEBSITE || ''}
${process.env.YOUR_LINKEDIN ? 'linkedin.com/in/' + process.env.YOUR_LINKEDIN : ''}`.trim();

// Load from UI-saved template if available
let EMAIL_SUBJECT = DEFAULT_SUBJECT;
let EMAIL_BODY    = DEFAULT_BODY;
try {
  const tpl = JSON.parse(fs.readFileSync('./emailTemplate.json', 'utf8'));
  if (tpl.subject) EMAIL_SUBJECT = tpl.subject;
  if (tpl.body)    EMAIL_BODY    = tpl.body;
  console.log('📝 Using custom template from emailTemplate.json');
} catch {
  // file doesn't exist yet — use defaults
}

const emails = emailList.map((email, i) => ({
  sno: i + 1,
  to: email,
  name: email.split('@')[0],
  subject: EMAIL_SUBJECT,
  body: EMAIL_BODY,
}));


// ─── Load / Init Send Log ────────────────────────────────────────────────────
let sendLog = { sent: [], failed: [], lastIndex: 0 };
if (fs.existsSync(LOG_FILE)) {
  sendLog = JSON.parse(fs.readFileSync(LOG_FILE, 'utf8'));
}
const alreadySent = new Set(sendLog.sent.map(r => r.to));

// ─── SMTP Transporter ────────────────────────────────────────────────────────
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

// ─── Helpers ─────────────────────────────────────────────────────────────────
const sleep = ms => new Promise(res => setTimeout(res, ms));

function saveLog() {
  fs.writeFileSync(LOG_FILE, JSON.stringify(sendLog, null, 2), 'utf8');
}

function formatTime(ms) {
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s`;
  return `${Math.floor(s / 60)}m ${s % 60}s`;
}

// ─── Email Builder ────────────────────────────────────────────────────────────
function buildEmailOptions(record) {
  const RESUME_FILE = process.env.RESUME_FILE || 'resume.pdf';
  const cvPath = path.resolve(__dirname, RESUME_FILE);
  
  const mailOptions = {
    from    : `"${process.env.SENDER_NAME}" <${process.env.SENDER_EMAIL}>`,
    to      : record.to,
    subject : record.subject,
    text    : record.body,
    // Optional HTML version for better rendering in Gmail etc.
    html    : record.body
      .replace(/\n/g, '<br>')
      .replace(/  •/g, '&nbsp;&nbsp;•'),
  };

  // Attach CV if it exists
  if (fs.existsSync(cvPath)) {
    mailOptions.attachments = [
      {
        filename: path.basename(cvPath),
        path: cvPath
      }
    ];
  } else {
    console.warn(`⚠️  CV not found at: ${cvPath} - emails will be sent without attachment`);
  }

  return mailOptions;
}

// ─── Main Loop ───────────────────────────────────────────────────────────────
async function run() {
  const senderDisplay = `${process.env.SENDER_NAME} <${process.env.SMTP_USER}>`;
  const RESUME_FILE = process.env.RESUME_FILE || 'resume.pdf';
  const cvPath = path.resolve(__dirname, RESUME_FILE);
  const cvExists = fs.existsSync(cvPath);
  
  console.log('\n══════════════════════════════════════════════════════════');
  console.log(' HR Email Outreach — Automated Sender');
  console.log('══════════════════════════════════════════════════════════');
  console.log(` Mode        : ${DRY_RUN ? '🔵 DRY RUN (no emails sent)' : '🔴 LIVE SEND'}`);
  console.log(` Sender      : ${senderDisplay}`);
  console.log(` Total       : ${emails.length} contacts`);
  console.log(` Starting    : index ${START}`);
  console.log(` Limit       : ${LIMIT} this session`);
  console.log(` Delay       : ${formatTime(DELAY_MS)} between emails`);
  console.log(` Batch       : ${BATCH_SIZE} emails → ${formatTime(BATCH_PAUSE_MS)} pause`);
  console.log(` CV Attached : ${cvExists ? '✅ ' + cvPath : '❌ NOT FOUND at ' + cvPath}`);
  console.log('══════════════════════════════════════════════════════════\n');

  if (!DRY_RUN && (!process.env.SMTP_USER || !process.env.SMTP_PASS ||
      process.env.SMTP_USER === 'your_gmail@gmail.com')) {
    console.error('❌  Missing SMTP credentials in .env.outreach. Edit the file first!');
    process.exit(1);
  }

  let sentThisSession = 0;
  let skipped         = 0;
  let failed          = 0;

  for (let i = START; i < emails.length; i++) {
    if (sentThisSession >= LIMIT) {
      console.log(`\n⏹  Reached session limit of ${LIMIT}. Run again with --start=${i} to continue.`);
      break;
    }

    const record = emails[i];

    // Skip already-sent
    if (alreadySent.has(record.to)) {
      skipped++;
      continue;
    }

    const progress = `[${i + 1}/${emails.length}]`;

    if (DRY_RUN) {
      console.log(`${progress} 📧 DRY → ${record.to} (${record.name})`);
      sentThisSession++;
      continue;
    }

    // ── Send ──────────────────────────────────────────────────────────────────
    try {
      const mailOpts = buildEmailOptions(record);
      const info     = await transporter.sendMail(mailOpts);

      sendLog.sent.push({
        sno      : record.sno,
        to       : record.to,
        name     : record.name,
        sentAt   : new Date().toISOString(),
        messageId: info.messageId,
      });
      sendLog.lastIndex = i;
      saveLog();

      sentThisSession++;
      console.log(`${progress} ✅ Sent  → ${record.to} (${record.name})`);
    } catch (err) {
      failed++;
      sendLog.failed.push({
        sno   : record.sno,
        to    : record.to,
        name  : record.name,
        error : err.message,
        at    : new Date().toISOString(),
      });
      saveLog();
      console.error(`${progress} ❌ FAIL  → ${record.to} — ${err.message}`);
    }

    // ── Batch pause ───────────────────────────────────────────────────────────
    if (sentThisSession > 0 && sentThisSession % BATCH_SIZE === 0) {
      console.log(`\n⏸  Batch of ${BATCH_SIZE} done. Pausing ${formatTime(BATCH_PAUSE_MS)} to stay under rate limits...\n`);
      await sleep(BATCH_PAUSE_MS);
    } else {
      await sleep(DELAY_MS);
    }
  }

  // ─── Summary ────────────────────────────────────────────────────────────────
  console.log('\n══════════════════════════════════════════════════════════');
  console.log(' Session Complete');
  console.log('══════════════════════════════════════════════════════════');
  console.log(` ✅ Sent this session : ${sentThisSession}`);
  console.log(` ⏭  Skipped (already) : ${skipped}`);
  console.log(` ❌ Failed            : ${failed}`);
  console.log(` 📊 Total sent ever  : ${sendLog.sent.length}`);
  console.log(` 💾 Log saved to     : ${path.resolve(LOG_FILE)}`);
  if (sendLog.lastIndex < emails.length - 1 && !DRY_RUN) {
    console.log(`\n▶  Resume next session with: node sendEmails.js --start=${sendLog.lastIndex + 1}`);
  }
  console.log('══════════════════════════════════════════════════════════\n');
}

run().catch(err => {
  console.error('💥 Fatal error:', err.message);
  process.exit(1);
});