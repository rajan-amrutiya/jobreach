# JobReach — Job Scraper + HR Email Outreach Platform

> Automatically scrapes jobs from Indian job boards, discovers **real** HR email addresses from company websites, and sends personalized outreach emails via Gmail.

[![Node.js](https://img.shields.io/badge/Node.js-18+-green)](https://nodejs.org)
[![React](https://img.shields.io/badge/React-18-blue)](https://react.dev)
[![License](https://img.shields.io/badge/license-ISC-lightgrey)](LICENSE)

---

## Project Structure

```
jobreach/
├── server.js              # Express backend API (port 3001)
├── jobApplier.js          # Multi-platform job scraper
├── jobResults.json        # Scraped job results (auto-generated, gitignored)
├── jobScraperConfig.json  # Scraper config (auto-generated, gitignored)
│
├── mail_sender/
│   ├── mail_sender.js        # Gmail SMTP sender (nodemailer)
│   ├── .env.outreach         # SMTP credentials (gitignored — never committed)
│   ├── emailTemplate.json    # Email subject + body (editable via UI, gitignored)
│   ├── hremailOutreach.json  # HR email pool (gitignored — your data)
│   ├── sendLog.json          # Sent/failed tracking (gitignored)
│   └── Rajan_Amrutiya.pdf   # Resume attached to every email (gitignored)
│
└── web/                   # React frontend dashboard (Vite)
    └── src/
        └── pages/
            ├── Dashboard.jsx   # Overview stats
            ├── Pipeline.jsx    # Live scraper logs (SSE)
            ├── Jobs.jsx        # Scraped job listings
            ├── Companies.jsx   # Discovered companies
            └── HREmails.jsx    # Email pool, template editor, send panel
```

---

## Setup

### 1. Install dependencies

```bash
# Backend
npm install

# Frontend
cd web && npm install

# Mail sender
cd mail_sender && npm install
```

### 2. Configure SMTP credentials

Create `mail_sender/.env.outreach`:

```env
SMTP_USER=your_gmail@gmail.com
SMTP_PASS=your_app_password        # Gmail App Password — NOT your account password
SENDER_NAME=Your Name
SENDER_EMAIL=your_gmail@gmail.com
DELAY_BETWEEN_EMAILS_MS=8000      # 8s between emails
BATCH_SIZE=50
BATCH_PAUSE_MS=120000             # 2min pause every 50 emails
LOG_FILE=./sendLog.json
```

> **Get Gmail App Password:** Google Account → Security → 2-Step Verification → App Passwords

### 3. Add your CV

Place your resume at: `mail_sender/your_resume.pdf` (you can change it later in `mail_sender/mail_sender.js`)

---

## Running

```bash
# Terminal 1 — Backend API
npm start

# Terminal 2 — Frontend
cd web && npm run dev
```

Open: **http://localhost:5173**

---

## Workflow

| Step | Where | What |
|------|-------|------|
| 1 | **Pipeline page** | Set role + city → Run Agent → scrapes Naukri, Indeed, LinkedIn, Shine |
| 2 | **HR Emails page** | Click "Discover from Jobs" → finds real company domains via MX lookup → scrapes contact pages for real emails |
| 3 | **Email Template** | Edit subject + body → Save |
| 4 | **Send** | Switch to Live Send mode → Click "🚀 Send Emails" → watch live logs |

---

## How Email Discovery Works

Unlike pattern-guessing (`hr@domain.com`), JobReach finds **real emails**:

1. **MX-validate** domain variations derived from company name (fast, no network needed)
2. **DuckDuckGo search** to find official company website
3. **Scrape contact/careers/about pages** via Jina AI reader
4. Only emails **literally found on company pages** are added — no guessing, no bounces

---

## Backend API

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/scrape` | Start job scraper |
| `GET` | `/api/scrape/stream` | SSE — live scraper logs |
| `GET` | `/api/jobs` | All scraped jobs |
| `GET` | `/api/companies` | Discovered companies |
| `GET` | `/api/hr-emails` | HR email pool with sent/queued/failed status |
| `POST` | `/api/hr-emails/add` | Add emails to pool |
| `POST` | `/api/hr-emails/discover` | Discover real emails from scraped companies (SSE) |
| `GET` | `/api/email/template` | Get email template |
| `POST` | `/api/email/template` | Save email template |
| `POST` | `/api/email/send` | Send emails via mail_sender.js (SSE) |

---

## Notes

- Emails already sent (tracked in `sendLog.json`) are **auto-skipped** — safe to re-run
- Use **Dry Run** mode first to preview without sending
- Gmail free tier: ~500 emails/day — the built-in delays keep you safely under limits
- Run the scraper for multiple cities to build a larger verified email pool
