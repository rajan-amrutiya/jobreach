/**
 * Multi-Platform Job Scraper
 * Scrapes Naukri, Indeed, LinkedIn, Shine, Hirist via Jina AI Reader.
 * No mocks, no seeds — pure user-input-driven live data.
 */

const axios = require('axios');
const fs    = require('fs').promises;

let CONFIG;
try {
  CONFIG = require('./jobScraperConfig.json');
} catch {
  CONFIG = {
    targetRole:   'nodejs developer',
    maxAgeInDays: 30,
    locations:    ['ahmedabad'],
    outputFile:   'jobResults.json',
    keywords:     ['node', 'nodejs', 'node.js', 'backend', 'express'],
  };
}

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const slugify = (s) =>
  s.toLowerCase().replace(/\./g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

// ──────────────────────────────────────────────────────────
//  Platform definitions
// ──────────────────────────────────────────────────────────

const PLATFORMS = [
  {
    name: 'Naukri',
    buildUrl: (role, location) =>
      `https://www.naukri.com/${slugify(role)}-jobs-in-${slugify(location)}`,
    parse: parseNaukriJobs,
  },
  {
    name: 'Indeed',
    buildUrl: (role, location) =>
      `https://in.indeed.com/jobs?q=${encodeURIComponent(role)}&l=${encodeURIComponent(location)}`,
    parse: parseIndeedJobs,
  },
  {
    name: 'LinkedIn',
    buildUrl: (role, location) =>
      `https://www.linkedin.com/jobs/search/?keywords=${encodeURIComponent(role)}&location=${encodeURIComponent(location + ', India')}`,
    parse: parseLinkedInJobs,
  },
  {
    name: 'Shine',
    buildUrl: (role, location) =>
      `https://www.shine.com/job-search/${slugify(role)}-jobs-in-${slugify(location)}`,
    parse: parseGenericJobs,
  },
  {
    name: 'Hirist',
    buildUrl: (role, location) =>
      `https://www.hirist.tech/search?q=${encodeURIComponent(role)}&location=${encodeURIComponent(location)}`,
    parse: parseGenericJobs,
  },
];

// ──────────────────────────────────────────────────────────
//  Shared helpers
// ──────────────────────────────────────────────────────────

function postedDayCount(text) {
  if (!text) return 0;
  const t = text.toLowerCase();
  const n = parseInt(t) || 1;
  if (t.includes('hour') || t.includes('just') || t.includes('today')) return 0;
  if (t.includes('day'))   return n;
  if (t.includes('week'))  return n * 7;
  if (t.includes('month')) return n * 30;
  return 0;
}

function normalizeKey(company, title) {
  return `${company}||${title}`.toLowerCase().replace(/[\s-_]/g, '');
}

// Returns true if the job's experience requirement matches the user's years.
// Uses ±1 year tolerance so e.g. 3 yrs matches "2-4 Yrs" and "3-5 Yrs".
// If no experience data available, defaults to include.
function matchesExperience(experienceStr, userYears) {
  if (!userYears || !experienceStr) return true;

  const s = experienceStr.toLowerCase().trim();

  if (s.includes('fresher') || s.includes('entry level')) return userYears <= 1;

  // "3+ Yrs"
  const plusMatch = s.match(/(\d+)\s*\+/);
  if (plusMatch) return userYears >= parseInt(plusMatch[1]);

  // "2-4 Yrs" / "2 to 4 Years"
  const rangeMatch = s.match(/(\d+)\s*[-–to]+\s*(\d+)/);
  if (rangeMatch) {
    const min = parseInt(rangeMatch[1]);
    const max = parseInt(rangeMatch[2]);
    return userYears >= min && userYears <= max;
  }

  // "3 Yrs" (single value)
  const singleMatch = s.match(/(\d+)\s*(?:yrs?|years?)/);
  if (singleMatch) return userYears === parseInt(singleMatch[1]);

  return true;
}

function makeJob(title, url, company, experience, postedDate, skills, location, source) {
  return {
    title:      title.trim(),
    url:        url || '',
    company:    company.trim() || 'Unknown Company',
    experience: experience || '',
    postedDate: postedDate || 'Unknown',
    skills:     skills || [],
    location,
    source,
    scrapedAt:  new Date().toISOString(),
  };
}

// ──────────────────────────────────────────────────────────
//  Platform parsers
// ──────────────────────────────────────────────────────────

function parseNaukriJobs(markdown, location, maxAgeInDays) {
  const jobs = [];
  const blocks = markdown.split(/\n## /);

  for (const block of blocks.slice(1)) {
    const lines = block.split('\n').map(l => l.trim()).filter(Boolean);
    if (!lines.length) continue;

    const titleMatch = lines[0].match(/^\[([^\]]+)\]\((https:\/\/www\.naukri\.com\/job-listings-[^)]+)\)/);
    if (!titleMatch) continue;
    const [, title, url] = titleMatch;

    let company = 'Unknown Company';
    for (const line of lines) {
      const m = line.match(/\[([^\]]+)\]\(https:\/\/www\.naukri\.com\/[^/]+-jobs-careers-\d+[^)]*\)/);
      if (m && m[1] !== 'Posted by') { company = m[1]; break; }
    }

    let experience = '';
    for (const line of lines) {
      const m = line.match(/(\d+[-–]\d+\s*Yrs?)/i);
      if (m) { experience = m[1]; break; }
    }

    let postedDate = 'Unknown';
    for (const line of lines) {
      const m = line.match(/(\d+\s+(?:day|week|month|hour)s?\s+ago)/i);
      if (m) { postedDate = m[1]; break; }
    }
    if (postedDate !== 'Unknown' && postedDayCount(postedDate) > maxAgeInDays) continue;

    const skills = [];
    for (const line of lines) {
      const m = line.match(/^\*\s+(.+)/);
      if (m && m[1].length < 60 && !m[1].toLowerCase().includes('save')) {
        skills.push(m[1].trim());
      }
    }

    jobs.push(makeJob(title, url, company, experience, postedDate, skills.slice(0, 8), location, 'Naukri'));
  }
  return jobs;
}

function parseIndeedJobs(markdown, location, maxAgeInDays) {
  const jobs = [];
  const blocks = markdown.split(/\n##+ /);

  for (const block of blocks.slice(1)) {
    const lines = block.split('\n').map(l => l.trim()).filter(Boolean);
    if (!lines.length) continue;

    const firstLine = lines[0];
    let title = '', url = '';

    const linkMatch = firstLine.match(/^\[([^\]]+)\]\((https?:\/\/[^)]+)\)/);
    if (linkMatch) {
      title = linkMatch[1];
      url   = linkMatch[2];
    } else {
      title = firstLine.replace(/\*\*/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').trim();
      if (title.length < 3 || title.length > 120) continue;
      for (const line of lines) {
        const m = line.match(/\((https?:\/\/(?:in\.)?indeed\.com\/[^)]+)\)/);
        if (m) { url = m[1]; break; }
      }
    }
    if (!title || title.length < 3) continue;

    let company = 'Unknown Company';
    for (const line of lines.slice(1, 8)) {
      const plain = line.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').trim();
      if (plain.length > 2 && plain.length < 65 &&
          !plain.startsWith('*') && !plain.match(/^[\d\s]+$/) &&
          !plain.toLowerCase().includes('ago') &&
          !plain.toLowerCase().includes('salary') &&
          !plain.match(/https?:/)) {
        company = plain;
        break;
      }
    }

    let experience = '';
    for (const line of lines) {
      const m = line.match(/(\d+\+?\s*[-–to]+\s*\d*\s*year)/i) || line.match(/(\d+\s*Yrs?)/i);
      if (m) { experience = m[1]; break; }
    }

    let postedDate = 'Unknown';
    for (const line of lines) {
      const m = line.match(/(\d+\s+(?:day|week|month|hour)s?\s+ago|just posted|today)/i);
      if (m) { postedDate = m[1]; break; }
    }
    if (postedDate !== 'Unknown' && postedDayCount(postedDate) > maxAgeInDays) continue;

    jobs.push(makeJob(title, url, company, experience, postedDate, [], location, 'Indeed'));
  }
  return jobs;
}

function parseLinkedInJobs(markdown, location, maxAgeInDays) {
  const jobs = [];
  const blocks = markdown.split(/\n###? /);

  for (const block of blocks.slice(1)) {
    const lines = block.split('\n').map(l => l.trim()).filter(Boolean);
    if (!lines.length) continue;

    const firstLine = lines[0];
    const linkMatch = firstLine.match(/^\[([^\]]+)\]\((https:\/\/www\.linkedin\.com\/jobs\/view\/[^)]+)\)/);
    if (!linkMatch) continue;
    const [, title, url] = linkMatch;

    let company = 'Unknown Company';
    for (const line of lines.slice(1, 6)) {
      const compLink = line.match(/\[([^\]]+)\]\(https:\/\/www\.linkedin\.com\/company\/[^)]+\)/);
      if (compLink) { company = compLink[1]; break; }
      const plain = line.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').trim();
      if (plain.length > 2 && plain.length < 65 && !plain.match(/https?:/) && !plain.match(/^\d/)) {
        company = plain; break;
      }
    }

    let postedDate = 'Unknown';
    for (const line of lines) {
      const m = line.match(/(\d+\s+(?:day|week|month|hour)s?\s+ago)/i);
      if (m) { postedDate = m[1]; break; }
    }
    if (postedDate !== 'Unknown' && postedDayCount(postedDate) > maxAgeInDays) continue;

    jobs.push(makeJob(title, url, company, '', postedDate, [], location, 'LinkedIn'));
  }
  return jobs;
}

// Generic parser — works for Shine, Hirist, and similar markdown-rendered job boards
function parseGenericJobs(markdown, location, maxAgeInDays, sourceName) {
  const jobs = [];
  const blocks = markdown.split(/\n##+ /);

  for (const block of blocks.slice(1)) {
    const lines = block.split('\n').map(l => l.trim()).filter(Boolean);
    if (!lines.length) continue;

    let title = '', url = '';

    const linkMatch = lines[0].match(/^\[([^\]]{3,100})\]\((https?:\/\/[^)]+)\)/);
    if (linkMatch) {
      title = linkMatch[1];
      url   = linkMatch[2];
    } else {
      title = lines[0].replace(/\*\*/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').trim();
      if (title.length < 3 || title.length > 120) continue;
      for (const line of lines) {
        const m = line.match(/\((https?:\/\/[^)]*(?:job|career|apply|opening)[^)]*)\)/i);
        if (m) { url = m[1]; break; }
      }
    }
    if (!title || title.length < 3) continue;

    let company = 'Unknown Company';
    for (const line of lines.slice(1, 8)) {
      const plain = line.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').trim();
      if (plain.length > 2 && plain.length < 65 &&
          !plain.startsWith('*') && !plain.startsWith('|') && !plain.startsWith('#') &&
          !plain.match(/^[\d\s]+$/) && !plain.toLowerCase().includes('ago') &&
          !plain.toLowerCase().includes('salary') && !plain.match(/https?:/)) {
        company = plain; break;
      }
    }

    let experience = '';
    for (const line of lines) {
      const m = line.match(/(\d+\+?\s*[-–to]+\s*\d*\s*year)/i) || line.match(/(\d+\s*Yrs?)/i);
      if (m) { experience = m[1]; break; }
    }

    let postedDate = 'Unknown';
    for (const line of lines) {
      const m = line.match(/(\d+\s+(?:day|week|month|hour)s?\s+ago|just posted|today)/i);
      if (m) { postedDate = m[1]; break; }
    }
    if (postedDate !== 'Unknown' && postedDayCount(postedDate) > maxAgeInDays) continue;

    jobs.push(makeJob(title, url, company, experience, postedDate, [], location, sourceName));
  }
  return jobs;
}

// ──────────────────────────────────────────────────────────
//  Core Jina fetch + multi-platform loop
// ──────────────────────────────────────────────────────────

async function fetchViaJina(url) {
  const response = await axios.get(`https://r.jina.ai/${url}`, {
    timeout: 50000,
    headers: { 'Accept': 'application/json', 'X-Return-Format': 'markdown' },
  });
  const content = response.data?.data?.content || response.data;
  return typeof content === 'string' ? content : JSON.stringify(content);
}

async function scrapeAllPlatforms(role, location, maxAgeInDays) {
  const allJobs = [];
  const seen    = new Set();

  for (const platform of PLATFORMS) {
    const url = platform.buildUrl(role, location);
    console.log(`  ↳ [${platform.name}] ${url}`);

    try {
      const markdown = await fetchViaJina(url);

      if (!markdown || markdown.length < 200) {
        console.log(`    ⚠ Empty or too-short response`);
        await sleep(1500);
        continue;
      }

      // Pass sourceName for generic parser
      const rawParse = platform.parse;
      const jobs = (rawParse === parseGenericJobs)
        ? parseGenericJobs(markdown, location, maxAgeInDays, platform.name)
        : rawParse(markdown, location, maxAgeInDays);

      // Filter by user's experience level (skip jobs clearly above/below)
      const expFiltered = jobs.filter(j => matchesExperience(j.experience, CONFIG.experienceYears));
      const skipped = jobs.length - expFiltered.length;

      let newCount = 0;
      for (const job of expFiltered) {
        const key = normalizeKey(job.company, job.title);
        if (!seen.has(key)) {
          seen.add(key);
          allJobs.push(job);
          newCount++;
        }
      }

      console.log(`    ✓ ${jobs.length} found, ${expFiltered.length} match exp (${skipped} filtered), ${newCount} unique`);

    } catch (err) {
      console.log(`    ✗ ${platform.name} failed: ${err.message}`);
    }

    await sleep(2500);
  }

  return allJobs;
}

// ──────────────────────────────────────────────────────────
//  Main
// ──────────────────────────────────────────────────────────

async function main() {
  console.log('\n🚀 Multi-Platform Job Scraper');
  console.log(`📍 Role:      ${CONFIG.targetRole}`);
  console.log(`🌍 Locations: ${CONFIG.locations.join(', ')}`);
  console.log(`📅 Max age:   ${CONFIG.maxAgeInDays} days`);
  console.log(`🔗 Platforms: ${PLATFORMS.map(p => p.name).join(', ')}\n`);

  const allResults = [];

  for (const location of CONFIG.locations) {
    console.log(`\n📍 ${location}`);

    try {
      const jobs = await scrapeAllPlatforms(CONFIG.targetRole, location, CONFIG.maxAgeInDays);

      if (!jobs.length) { console.log(`  ⚠ No jobs found`); continue; }

      const byCompany = {};
      for (const job of jobs) {
        if (!byCompany[job.company]) {
          byCompany[job.company] = {
            company:    job.company,
            website:    '',
            location,
            careerPage: job.url,
            jobs:       [],
          };
        }
        byCompany[job.company].jobs.push({ ...job, careerPage: byCompany[job.company].careerPage });
      }

      allResults.push(...Object.values(byCompany));
      await sleep(3000);

    } catch (err) {
      console.error(`❌ ${location}: ${err.message}`);
    }
  }

  await fs.writeFile(CONFIG.outputFile, JSON.stringify(allResults, null, 2), 'utf8');

  const totalJobs = allResults.reduce((s, r) => s + r.jobs.length, 0);
  console.log(`\n${'─'.repeat(52)}`);
  console.log(`✅  Done! ${allResults.length} companies · ${totalJobs} jobs`);
  console.log(`💾  Saved → ${CONFIG.outputFile}`);
  console.log(`${'─'.repeat(52)}\n`);

  // Per-source breakdown
  const bySource = {};
  allResults.forEach(r => r.jobs.forEach(j => { bySource[j.source] = (bySource[j.source] || 0) + 1; }));
  Object.entries(bySource).forEach(([src, n]) => console.log(`   ${src}: ${n} jobs`));
}

main().catch(console.error);
