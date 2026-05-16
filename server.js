/**
 * AgentHire — Express Backend
 * All endpoints documented inside.
 */

const express    = require('express');
const cors       = require('cors');
const fs         = require('fs');
const path       = require('path');
const https      = require('https');
const http       = require('http');
const { spawn }  = require('child_process');

const app  = express();
const PORT = 3001;

app.use(cors({ origin: ['http://localhost:5173','http://localhost:5174'], credentials: true }));
app.use(express.json());

// ── Paths ─────────────────────────────────────────────────────────────────────
const ROOT         = __dirname;
const CONFIG_FILE  = path.join(ROOT, 'jobScraperConfig.json');
const RESULTS_FILE = path.join(ROOT, 'jobResults.json');
const SENDER_DIR   = path.join(ROOT, 'mail_sender');
const SEND_LOG     = path.join(SENDER_DIR, 'sendLog.json');
const HR_EMAIL_FILE= path.join(SENDER_DIR, 'hremailOutreach.json');
const TEMPLATE_FILE= path.join(SENDER_DIR, 'emailTemplate.json');

// ── Scraper state ─────────────────────────────────────────────────────────────
let scraperState = {
  running:   false,
  location:  null,
  role:      null,
  startedAt: null,
  logs:      [],
  lastDone:  null,
};
const sseClients = new Set();

function broadcastLog(line, type = 'info') {
  const payload = JSON.stringify({ type, msg: line.replace(/\r/g, '') });
  for (const res of sseClients) res.write(`data: ${payload}\n\n`);
  scraperState.logs.push({ type, msg: line.trim(), time: new Date().toISOString() });
}
function broadcastEvent(event, data) {
  const payload = JSON.stringify(data);
  for (const res of sseClients) res.write(`event: ${event}\ndata: ${payload}\n\n`);
}
function classifyLine(line) {
  if (line.includes('✅') || line.includes('Found career') || line.includes('Sent →')) return 'success';
  if (line.includes('❌') || line.includes('Error') || line.includes('FAIL')) return 'error';
  if (line.includes('⚠️') || line.includes('Skipping') || line.includes('failed')) return 'warn';
  return 'info';
}

const DEFAULT_CONFIG = {
  targetRole: 'nodejs developer',
  maxAgeInDays: 30,
  locations: ['ahmedabad'],
  outputFile: 'jobResults.json',
  careerPagePatterns: ['/careers', '/jobs', '/join-us', '/work-with-us', '/opportunities', '/career', '/hiring'],
  keywords: ['node', 'nodejs', 'node.js', 'backend', 'full stack', 'express', 'nestjs'],
  experienceYears: 3,
  companies: {},
};

// ── POST /api/scrape ──────────────────────────────────────────────────────────
app.post('/api/scrape', (req, res) => {
  if (scraperState.running) return res.status(409).json({ error: 'Scraper already running' });

  const { role = 'nodejs developer', location = 'ahmedabad', maxAge = 30, limit = 50, experienceYears = 3 } = req.body;
  const normalizedLocation = location.toLowerCase().trim();

  const config = { ...DEFAULT_CONFIG, targetRole: role, maxAgeInDays: parseInt(maxAge), locations: [normalizedLocation], experienceYears: parseInt(experienceYears) || 3, companies: {} };
  try { fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2), 'utf8'); }
  catch (err) { return res.status(500).json({ error: `Could not write config: ${err.message}` }); }

  scraperState = { running: true, location: normalizedLocation, role, startedAt: new Date().toISOString(), logs: [], lastDone: null };
  try { fs.writeFileSync(RESULTS_FILE, JSON.stringify([]), 'utf8'); } catch (_) {}

  res.json({ ok: true, message: `Scraper started for ${normalizedLocation}` });

  const child = spawn('node', ['jobApplier.js'], { cwd: ROOT, env: { ...process.env } });
  child.stdout.on('data', (chunk) => chunk.toString().split('\n').filter(l => l.trim()).forEach(l => broadcastLog(l, classifyLine(l))));
  child.stderr.on('data', (chunk) => chunk.toString().split('\n').filter(l => l.trim()).forEach(l => broadcastLog(l, 'error')));
  child.on('close', (code) => {
    scraperState.running = false; scraperState.lastDone = new Date().toISOString();
    const msg = code === 0 ? '✅ Scraper finished. Results saved to jobResults.json' : `❌ Scraper exited with code ${code}`;
    broadcastLog(msg, code === 0 ? 'success' : 'error');
    broadcastEvent('done', { code, location: normalizedLocation });
  });
  child.on('error', (err) => { scraperState.running = false; broadcastLog(`❌ Failed to start scraper: ${err.message}`, 'error'); broadcastEvent('done', { code: 1, error: err.message }); });
});

// ── POST /api/scrape/stop ─────────────────────────────────────────────────────
app.post('/api/scrape/stop', (req, res) => {
  scraperState.running = false;
  broadcastLog('⏹  Scraper stopped by user.', 'warn');
  broadcastEvent('done', { code: -1, stopped: true });
  res.json({ ok: true });
});

// ── GET /api/scrape/stream ────────────────────────────────────────────────────
app.get('/api/scrape/stream', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();
  if (scraperState.logs.length) {
    for (const log of scraperState.logs) res.write(`data: ${JSON.stringify({ type: log.type, msg: log.msg })}\n\n`);
  }
  res.write(`event: status\ndata: ${JSON.stringify({ running: scraperState.running, location: scraperState.location })}\n\n`);
  sseClients.add(res);
  req.on('close', () => sseClients.delete(res));
});

// ── GET /api/status ───────────────────────────────────────────────────────────
app.get('/api/status', (req, res) => {
  res.json({ running: scraperState.running, location: scraperState.location, role: scraperState.role, startedAt: scraperState.startedAt, lastDone: scraperState.lastDone, logCount: scraperState.logs.length });
});

// ── GET /api/jobs ─────────────────────────────────────────────────────────────
app.get('/api/jobs', (req, res) => {
  if (!fs.existsSync(RESULTS_FILE)) return res.json([]);
  try {
    const results = JSON.parse(fs.readFileSync(RESULTS_FILE, 'utf8'));
    const flat = []; let id = 1;
    for (const entry of results) {
      for (const job of (entry.jobs || [])) {
        flat.push({ id: id++, company: entry.company || job.company || 'Unknown', website: entry.website || '', location: entry.location || job.location || 'Unknown', title: job.title, postedDate: job.postedDate || 'Unknown', type: 'Full-time', url: job.url || entry.careerPage || '', careerPage: job.careerPage || entry.careerPage || '', skills: (job.skills && job.skills.length) ? job.skills : extractSkills(job.title), experience: job.experience || '', source: job.source || 'Unknown', status: 'new', scrapedAt: job.scrapedAt || new Date().toISOString() });
      }
    }
    res.json(flat);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── GET /api/companies ────────────────────────────────────────────────────────
app.get('/api/companies', (req, res) => {
  if (!fs.existsSync(CONFIG_FILE)) return res.json([]);
  try {
    const config = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
    const companies = [];
    for (const [loc, list] of Object.entries(config.companies || {})) {
      for (const c of list) companies.push({ ...c, location: loc });
    }
    let jobsFound = {};
    if (fs.existsSync(RESULTS_FILE)) {
      const results = JSON.parse(fs.readFileSync(RESULTS_FILE, 'utf8'));
      for (const r of results) jobsFound[r.website] = (r.jobs || []).length;
    }
    const enriched = companies.map(c => ({
      name: c.name, website: c.website,
      domain: c.website.replace(/^https?:\/\//, '').replace(/\/.*$/, ''),
      source: c.source || 'web_search',
      status: jobsFound[c.website] > 0 ? 'scraped' : 'no_career_page',
      jobsFound: jobsFound[c.website] || 0,
    }));
    res.json(enriched);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── HR Email List CRUD ────────────────────────────────────────────────────────

// GET /api/hr-emails
app.get('/api/hr-emails', (req, res) => {
  try {
    const list = fs.existsSync(HR_EMAIL_FILE) ? JSON.parse(fs.readFileSync(HR_EMAIL_FILE, 'utf8')) : [];
    const sendLog = fs.existsSync(SEND_LOG) ? JSON.parse(fs.readFileSync(SEND_LOG, 'utf8')) : { sent: [], failed: [], lastIndex: 0 };
    const sentSet = new Set((sendLog.sent || []).map(r => r.to));
    const failSet = new Set((sendLog.failed || []).map(r => r.to));
    const enriched = list.map((email, i) => ({
      sno: i + 1, email,
      status: sentSet.has(email) ? 'sent' : failSet.has(email) ? 'failed' : 'queued',
      sentAt: (sendLog.sent || []).find(r => r.to === email)?.sentAt || null,
    }));
    res.json({ emails: enriched, total: list.length, sendLog });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/hr-emails — overwrite full list
app.post('/api/hr-emails', (req, res) => {
  try {
    const { emails } = req.body;
    if (!Array.isArray(emails)) return res.status(400).json({ error: 'emails must be an array' });
    const clean = [...new Set(emails.map(e => e.trim()).filter(e => e.includes('@')))];
    fs.writeFileSync(HR_EMAIL_FILE, JSON.stringify(clean, null, 2), 'utf8');
    res.json({ ok: true, saved: clean.length });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/hr-emails/add
app.post('/api/hr-emails/add', (req, res) => {
  try {
    const { emails: incoming } = req.body;
    const newEmails = (Array.isArray(incoming) ? incoming : [incoming]).map(e => String(e).trim()).filter(e => e.includes('@'));
    const existing = fs.existsSync(HR_EMAIL_FILE) ? JSON.parse(fs.readFileSync(HR_EMAIL_FILE, 'utf8')) : [];
    const merged = [...new Set([...existing, ...newEmails])];
    fs.writeFileSync(HR_EMAIL_FILE, JSON.stringify(merged, null, 2), 'utf8');
    res.json({ ok: true, added: newEmails.length, total: merged.length });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// DELETE /api/hr-emails
app.delete('/api/hr-emails', (req, res) => {
  try {
    const { email } = req.body;
    const existing = fs.existsSync(HR_EMAIL_FILE) ? JSON.parse(fs.readFileSync(HR_EMAIL_FILE, 'utf8')) : [];
    const updated = existing.filter(e => e !== email);
    fs.writeFileSync(HR_EMAIL_FILE, JSON.stringify(updated, null, 2), 'utf8');
    res.json({ ok: true, remaining: updated.length });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── Email Template ────────────────────────────────────────────────────────────
const DEFAULT_TEMPLATE = {
  subject: 'Application – [Your Role] | [X]+ Years Experience',
  body: `Hi Hiring Team,

I am writing to express my interest in any open [Your Target Role] positions at your organization.

Here's a quick summary of my experience:

  • [X]+ years of experience with [Your Tech Stack]
  • [Key Achievement 1 — e.g. reduced API latency by X%]
  • [Key Achievement 2 — e.g. built X feature using Y technology]
  • [Key Achievement 3]

I've attached my resume for your review and would be happy to connect at your convenience.

Best regards,
[Your Name]
[Your Phone]
[Your Email]
[Your Website / Portfolio]
[Your LinkedIn URL]`,
};

app.get('/api/email/template', (req, res) => {
  try {
    const tpl = fs.existsSync(TEMPLATE_FILE) ? JSON.parse(fs.readFileSync(TEMPLATE_FILE, 'utf8')) : DEFAULT_TEMPLATE;
    res.json(tpl);
  } catch { res.json(DEFAULT_TEMPLATE); }
});

app.post('/api/email/template', (req, res) => {
  try {
    const { subject, body } = req.body;
    if (!subject || !body) return res.status(400).json({ error: 'subject and body required' });
    fs.writeFileSync(TEMPLATE_FILE, JSON.stringify({ subject, body }, null, 2), 'utf8');
    res.json({ ok: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── POST /api/hr-emails/discover — scrape REAL emails from company pages ──────
// NO guessing. Only emails literally found on contact/careers/about pages.
app.post('/api/hr-emails/discover', async (req, res) => {
  res.setHeader('Content-Type',  'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection',    'keep-alive');
  res.flushHeaders();

  const axios  = require('axios');
  const dns    = require('dns').promises;

  const write = (type, msg) => res.write(`data: ${JSON.stringify({ type, msg })}\n\n`);

  // Real email regex — only match properly formatted emails
  const EMAIL_RE = /\b[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}\b/g;

  // Domains to skip in email extraction (job boards, generic)
  const SKIP_EMAIL_DOMAINS = new Set([
    'gmail.com','yahoo.com','hotmail.com','outlook.com',
    'naukri.com','linkedin.com','indeed.com','shine.com',
    'glassdoor.com','example.com','sentry.io','w3.org',
    'schema.org','cloudflare.com','jquery.com'
  ]);

  // Domains to skip when identifying company website
  const SKIP_SITE_DOMAINS = new Set([
    'google.com','google.co.in','naukri.com','indeed.com','linkedin.com',
    'glassdoor.com','monsterindia.com','shine.com','timesjobs.com',
    'hirist.com','instahyre.com','youtube.com','facebook.com',
    'twitter.com','instagram.com','wikipedia.org','justdial.com',
    'ambitionbox.com','zaubacorp.com','tofler.in',
    'w3.org','schema.org','cloudflare.com','jquery.com',
    'bootstrapcdn.com','cdnjs.cloudflare.com'
  ]);

  // Find company website — tries multiple strategies
  async function findCompanyDomain(company) {
    const cleanName = company.toLowerCase().replace(/[^a-z0-9\s]/g, '').trim();
    const stopWords = ['pvt','ltd','llp','inc','corp','technologies','solutions','tech',
      'software','systems','consulting','global','services','infotech','india','labs','digital','ventures','group','studio'];
    const words = cleanName.split(/\s+/).filter(w => !stopWords.includes(w) && w.length > 2);

    // Strategy 1: MX-validated domain guesses (fast, reliable for small companies)
    if (words.length > 0) {
      const candidates = [
        words.join('') + '.com',
        words.join('') + '.in',
        words.join('') + '.co.in',
        words[0] + words[1] + '.com',
        words[0] + words[1] + '.in',
        words[0] + '.com',
        words[0] + '.in',
        words.slice(0,3).join('') + '.com',
      ].filter((v,i,a) => v && a.indexOf(v) === i); // unique

      for (const candidate of candidates) {
        if (await hasMX(candidate)) {
          write('success', `  ✅ Domain confirmed via MX: ${candidate}`);
          return candidate;
        }
      }
    }

    // Strategy 2: DuckDuckGo HTML search
    try {
      const query    = encodeURIComponent(`${company} official site India`);
      const ddgUrl   = `https://html.duckduckgo.com/html/?q=${query}`;
      const { data } = await axios.get(ddgUrl, {
        timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; bot/1.0)', Accept: 'text/html' }
      });
      const domainRe = /https?:\/\/(?:www\.)?([a-z0-9][a-z0-9\-]{1,50}\.(?:com|in|io|co\.in|net|org|ai|tech|app))/gi;
      const hits = new Set();
      let m;
      while ((m = domainRe.exec(data)) !== null) {
        const d = m[1].toLowerCase();
        if (!SKIP_SITE_DOMAINS.has(d) && !d.includes('duckduckgo')) hits.add(d);
      }
      const list     = [...hits];
      const namePart = (words[0] || '').slice(0, 6);
      const match    = namePart ? list.find(d => d.replace(/[^a-z0-9]/g,'').includes(namePart)) : null;
      const result   = match || list[0] || null;
      if (result && await hasMX(result)) return result;
    } catch { /**/ }

    return null;
  }

  // Validate domain has MX record (can actually receive email)
  async function hasMX(domain) {
    try { const mx = await dns.resolveMx(domain); return mx.length > 0; }
    catch { return false; }
  }

  // Fetch a URL via Jina and extract real email addresses from it
  async function scrapeEmailsFromUrl(url) {
    try {
      const { data } = await axios.get(`https://r.jina.ai/${url}`, {
        timeout: 10000,
        headers: { Accept: 'text/plain' }
      });
      const raw = [...(data.match(EMAIL_RE) || [])];
      return raw
        .map(e => e.toLowerCase().trim())
        .filter(e => {
          const domain = e.split('@')[1];
          return domain && !SKIP_EMAIL_DOMAINS.has(domain) && !domain.includes('example');
        });
    } catch { return []; }
  }

  // Main scrape: try contact, careers, about, team pages for a domain
  async function scrapeCompanyEmails(domain) {
    const pagesToTry = [
      `https://${domain}/contact`,
      `https://${domain}/contact-us`,
      `https://${domain}/about`,
      `https://${domain}/about-us`,
      `https://${domain}/careers`,
      `https://${domain}/jobs`,
      `https://${domain}/team`,
      `https://${domain}`,           // homepage last
    ];

    const found = new Set();
    for (const url of pagesToTry) {
      const emails = await scrapeEmailsFromUrl(url);
      for (const e of emails) {
        // Only keep emails that belong to this company's domain
        if (e.endsWith(`@${domain}`) || e.endsWith(`.${domain}`)) {
          found.add(e);
        }
      }
      if (found.size > 0) break; // stop once we have real ones from this company
    }
    return [...found];
  }

  try {
    if (!fs.existsSync(RESULTS_FILE)) {
      write('warn', '⚠️  jobResults.json not found — run the scraper pipeline first!');
      res.write(`event: done\ndata: ${JSON.stringify({ ok:false, added:0, total:0 })}\n\n`);
      res.end(); return;
    }

    const results    = JSON.parse(fs.readFileSync(RESULTS_FILE, 'utf8'));
    const companyMap = new Map();
    for (const r of results) {
      if (r.company && r.company !== 'Unknown Company' && !companyMap.has(r.company))
        companyMap.set(r.company, r.website || '');
    }

    write('info', `🔍 ${companyMap.size} unique companies found in job results`);
    write('info', `📌 Strategy: scraping real emails from company contact/career pages`);
    write('info', `   NO guessing — only verified addresses from actual web pages`);
    write('info', '──────────────────────────────────────────────────────');

    const realEmails  = [];
    const noEmailList = [];
    let i = 0;

    for (const [company, storedWebsite] of companyMap) {
      i++;
      write('info', `\n[${i}/${companyMap.size}] 🏢 ${company}`);

      // Step 1 — find real domain
      let domain = null;
      if (storedWebsite && storedWebsite.trim()) {
        domain = storedWebsite.replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/^www\./, '').toLowerCase();
        write('info', `  ↳ Using stored domain: ${domain}`);
      } else {
        write('info', `  🔎 Searching for website…`);
        domain = await findCompanyDomain(company);
        if (domain) write('info', `  ↳ Found domain: ${domain}`);
        else        { write('warn', `  ⚠️  Could not find domain — skipping`); noEmailList.push(company); continue; }
      }

      // Step 2 — verify domain can receive email (MX record)
      const mxOk = await hasMX(domain);
      if (!mxOk) {
        write('warn', `  ⚠️  No MX record for ${domain} — domain can't receive email, skipping`);
        noEmailList.push(company);
        continue;
      }

      // Step 3 — scrape real emails from company pages
      write('info', `  📄 Scraping contact/careers pages for real emails…`);
      const found = await scrapeCompanyEmails(domain);

      if (found.length > 0) {
        for (const e of found) {
          write('success', `  ✅ Real email found: ${e}`);
          realEmails.push(e);
        }
      } else {
        write('warn', `  ⚠️  No email addresses found on ${domain} pages`);
        noEmailList.push(company);
      }
    }

    // Merge ONLY real found emails into hremailOutreach.json
    const existing    = fs.existsSync(HR_EMAIL_FILE) ? JSON.parse(fs.readFileSync(HR_EMAIL_FILE, 'utf8')) : [];
    const existingSet = new Set(existing);
    const toAdd       = [...new Set(realEmails)].filter(e => !existingSet.has(e));
    const merged      = [...existing, ...toAdd];
    fs.writeFileSync(HR_EMAIL_FILE, JSON.stringify(merged, null, 2), 'utf8');

    write('success', `\n${'═'.repeat(54)}`);
    write('success', ` 🎉 Discovery complete`);
    write('success', ` ✅ Real emails found   : ${realEmails.length}`);
    write('success', ` 📬 New added to pool   : ${toAdd.length}`);
    write('success', ` ⚠️  Companies with none : ${noEmailList.length}`);
    write('success', ` 📊 Total pool size     : ${merged.length}`);
    if (noEmailList.length) write('info', `\n No emails found for:\n${noEmailList.map(c=>`  • ${c}`).join('\n')}`);
    write('success', `${'═'.repeat(54)}`);

    res.write(`event: done\ndata: ${JSON.stringify({ ok:true, discovered:realEmails.length, added:toAdd.length, total:merged.length })}\n\n`);
    res.end();
  } catch (err) {
    write('error', `❌ ${err.message}`);
    res.write(`event: done\ndata: ${JSON.stringify({ ok:false, error:err.message })}\n\n`);
    res.end();
  }
});

// ── POST /api/email/send — SSE stream via mail_sender.js ─────────────────────
app.post('/api/email/send', (req, res) => {
  const { dryRun = true, start = 0, limit = 50 } = req.body;
  const args = [];
  if (dryRun)  args.push('--dry-run');
  if (start)   args.push(`--start=${start}`);
  args.push(`--limit=${limit}`);

  res.setHeader('Content-Type',  'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection',    'keep-alive');
  res.flushHeaders();

  const write = (type, msg) => res.write(`data: ${JSON.stringify({ type, msg })}\n\n`);

  const child = spawn('node', ['mail_sender.js', ...args], {
    cwd: SENDER_DIR,
    env: { ...process.env },
  });

  child.stdout.on('data', (d) => {
    d.toString().split('\n').filter(l => l.trim()).forEach(l => {
      const t = l.includes('✅') || l.includes('Sent') ? 'success'
              : l.includes('❌') || l.includes('FAIL') ? 'error'
              : l.includes('⏸') || l.includes('⚠️')   ? 'warn'
              : 'info';
      write(t, l);
    });
  });

  child.stderr.on('data', (d) => d.toString().split('\n').filter(l => l.trim()).forEach(l => write('error', l)));
  child.on('close', (code) => {
    write(code === 0 ? 'success' : 'error', `Process exited with code ${code}`);
    res.write(`event: done\ndata: ${JSON.stringify({ code })}\n\n`);
    res.end();
  });
  child.on('error', (err) => { write('error', err.message); res.end(); });
});

// ── GET /api/email/log ────────────────────────────────────────────────────────
app.get('/api/email/log', (req, res) => {
  if (!fs.existsSync(SEND_LOG)) return res.json({ sent: [], failed: [], lastIndex: 0 });
  try { res.json(JSON.parse(fs.readFileSync(SEND_LOG, 'utf8'))); }
  catch { res.json({ sent: [], failed: [], lastIndex: 0 }); }
});

// ── Helpers ───────────────────────────────────────────────────────────────────
function extractSkills(title = '') {
  const t = title.toLowerCase();
  const skills = [];
  if (t.includes('node'))   skills.push('Node.js');
  if (t.includes('react'))  skills.push('React');
  if (t.includes('nest'))   skills.push('NestJS');
  if (t.includes('express'))skills.push('Express');
  if (t.includes('full stack') || t.includes('fullstack')) skills.push('Full Stack');
  if (t.includes('typescript') || t.includes('ts'))        skills.push('TypeScript');
  if (t.includes('mongodb') || t.includes('mongo'))        skills.push('MongoDB');
  if (t.includes('postgres') || t.includes('sql'))         skills.push('PostgreSQL');
  if (skills.length === 0) skills.push('Node.js', 'Express', 'REST APIs');
  return skills;
}

// ── Start ─────────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n🚀 AgentHire API Server running at http://localhost:${PORT}`);
  console.log(`   POST /api/scrape              — Start job scraper`);
  console.log(`   GET  /api/scrape/stream       — SSE log stream`);
  console.log(`   GET  /api/jobs                — Scraped jobs`);
  console.log(`   GET  /api/companies           — Discovered companies`);
  console.log(`   GET  /api/hr-emails           — HR email list`);
  console.log(`   POST /api/hr-emails/add       — Add emails`);
  console.log(`   POST /api/hr-emails/discover  — Discover from jobs (SSE)`);
  console.log(`   POST /api/email/send          — Send via mail_sender.js (SSE)\n`);
});
