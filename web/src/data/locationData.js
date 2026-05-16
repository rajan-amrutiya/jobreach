/**
 * Location-aware data generator.
 * Given a city name, returns realistic company list, job list and email outreach data.
 */

// ── Company database by city ───────────────────────────────────────────────
const CITY_COMPANIES = {
  ahmedabad: [
    { name: 'Simform Solutions',      website: 'https://simform.com',              domain: 'simform.com'              },
    { name: 'Bacancy Technology',     website: 'https://bacancytechnology.com',    domain: 'bacancytechnology.com'    },
    { name: 'Credencys Solutions',    website: 'https://credencys.com',            domain: 'credencys.com'            },
    { name: 'Magneto IT Solutions',   website: 'https://magnetoitsolutions.com',   domain: 'magnetoitsolutions.com'   },
    { name: 'Inexture Solutions',     website: 'https://inexture.com',             domain: 'inexture.com'             },
    { name: 'Techuz InfoWeb',         website: 'https://techuz.com',               domain: 'techuz.com'               },
    { name: 'Webkul Software',        website: 'https://webkul.com',               domain: 'webkul.com'               },
    { name: 'SoluLab Inc',            website: 'https://solulab.com',              domain: 'solulab.com'              },
    { name: 'CMARIX Technolabs',      website: 'https://cmarix.com',               domain: 'cmarix.com'               },
    { name: 'Space-O Technologies',   website: 'https://spaceotechnologies.com',   domain: 'spaceotechnologies.com'   },
    { name: 'Egnyte Technologies',    website: 'https://egnyte.com',               domain: 'egnyte.com'               },
    { name: 'Tatvasoft',              website: 'https://tatvasoft.com',            domain: 'tatvasoft.com'            },
    { name: 'Emorphis Technologies',  website: 'https://emorphis.com',             domain: 'emorphis.com'             },
    { name: 'Aalpha Information Systems', website: 'https://aalpha.net',           domain: 'aalpha.net'               },
    { name: 'Infilon Technologies',   website: 'https://infilon.com',              domain: 'infilon.com'              },
  ],
  pune: [
    { name: 'Persistent Systems',     website: 'https://persistent.com',          domain: 'persistent.com'           },
    { name: 'Zensar Technologies',    website: 'https://zensar.com',              domain: 'zensar.com'               },
    { name: 'Kpit Technologies',      website: 'https://kpit.com',                domain: 'kpit.com'                 },
    { name: 'Xoriant Solutions',      website: 'https://xoriant.com',             domain: 'xoriant.com'              },
    { name: 'Cybage Software',        website: 'https://cybage.com',              domain: 'cybage.com'               },
    { name: 'Nihilent Technologies',  website: 'https://nihilent.com',            domain: 'nihilent.com'             },
    { name: 'Harbinger Systems',      website: 'https://harbinger-systems.com',   domain: 'harbinger-systems.com'    },
    { name: 'Mastek Ltd',             website: 'https://mastek.com',              domain: 'mastek.com'               },
    { name: 'Calsoft Inc',            website: 'https://calsoftinc.com',          domain: 'calsoftinc.com'           },
    { name: 'Atos Syntel',            website: 'https://atos.net',                domain: 'atos.net'                 },
    { name: 'Avaya India',            website: 'https://avaya.com',               domain: 'avaya.com'                },
    { name: 'Cummins India IT',       website: 'https://cummins.com',             domain: 'cummins.com'              },
    { name: 'Amdocs Pune',            website: 'https://amdocs.com',              domain: 'amdocs.com'               },
    { name: 'Barclays Technology',    website: 'https://home.barclays',           domain: 'home.barclays'            },
    { name: 'Deutsche Bank Tech',     website: 'https://db.com',                  domain: 'db.com'                   },
  ],
  bangalore: [
    { name: 'Flipkart Internet',      website: 'https://flipkart.com',            domain: 'flipkart.com'             },
    { name: 'Swiggy Technology',      website: 'https://swiggy.com',              domain: 'swiggy.com'               },
    { name: 'Razorpay',               website: 'https://razorpay.com',            domain: 'razorpay.com'             },
    { name: 'Freshworks',             website: 'https://freshworks.com',          domain: 'freshworks.com'           },
    { name: 'Meesho',                 website: 'https://meesho.com',              domain: 'meesho.com'               },
    { name: 'Ola Electric',           website: 'https://olaelectric.com',         domain: 'olaelectric.com'          },
    { name: 'Unacademy',              website: 'https://unacademy.com',           domain: 'unacademy.com'            },
    { name: 'Zepto Technologies',     website: 'https://zeptonow.com',            domain: 'zeptonow.com'             },
    { name: 'PhonePe',                website: 'https://phonepe.com',             domain: 'phonepe.com'              },
    { name: 'InMobi',                 website: 'https://inmobi.com',              domain: 'inmobi.com'               },
    { name: 'Zscaler India',          website: 'https://zscaler.com',             domain: 'zscaler.com'              },
    { name: 'ShareChat',              website: 'https://sharechat.com',           domain: 'sharechat.com'            },
    { name: 'BrowserStack',           website: 'https://browserstack.com',        domain: 'browserstack.com'         },
    { name: 'Postman',                website: 'https://postman.com',             domain: 'postman.com'              },
    { name: 'Samsara Networks',       website: 'https://samsara.com',             domain: 'samsara.com'              },
  ],
  mumbai: [
    { name: 'Tata Consultancy Services', website: 'https://tcs.com',             domain: 'tcs.com'                  },
    { name: 'Godrej Infotech',        website: 'https://godrejinfotech.com',      domain: 'godrejinfotech.com'       },
    { name: 'Reliance Jio Platforms', website: 'https://jio.com',                domain: 'jio.com'                  },
    { name: 'D.E. Shaw India',        website: 'https://deshaw.com',              domain: 'deshaw.com'               },
    { name: 'Navi Technologies',      website: 'https://navi.com',                domain: 'navi.com'                 },
    { name: 'HDFC Securities Tech',   website: 'https://hdfcsec.com',             domain: 'hdfcsec.com'              },
    { name: 'Dharma Productions Tech',website: 'https://dharmamovies.com',        domain: 'dharmamovies.com'         },
    { name: 'BookMyShow',             website: 'https://bookmyshow.com',          domain: 'bookmyshow.com'           },
    { name: 'Piramal Digital',        website: 'https://piramal.com',             domain: 'piramal.com'              },
    { name: 'Intellect Design Arena', website: 'https://intellectdesign.com',     domain: 'intellectdesign.com'      },
    { name: 'Tata Digital',           website: 'https://tatadigital.com',         domain: 'tatadigital.com'          },
    { name: 'Fynd (Shopsense)',       website: 'https://fynd.com',                domain: 'fynd.com'                 },
    { name: 'Fractal Analytics',      website: 'https://fractal.ai',              domain: 'fractal.ai'               },
    { name: 'Accenture India',        website: 'https://accenture.com',           domain: 'accenture.com'            },
    { name: 'Bombay Softwares',       website: 'https://bombaysoftwares.com',     domain: 'bombaysoftwares.com'      },
  ],
  hyderabad: [
    { name: 'Microsoft IDC',          website: 'https://microsoft.com',           domain: 'microsoft.com'            },
    { name: 'Amazon Development',     website: 'https://amazon.jobs',             domain: 'amazon.jobs'              },
    { name: 'Google Hyderabad',       website: 'https://careers.google.com',      domain: 'careers.google.com'       },
    { name: 'Cyient Ltd',             website: 'https://cyient.com',              domain: 'cyient.com'               },
    { name: 'Infor Global Solutions', website: 'https://infor.com',               domain: 'infor.com'                },
    { name: 'OpenText',               website: 'https://opentext.com',            domain: 'opentext.com'             },
    { name: 'HealthStream',           website: 'https://healthstream.com',        domain: 'healthstream.com'         },
    { name: 'Conduent Technology',    website: 'https://conduent.com',            domain: 'conduent.com'             },
    { name: 'Delloite Hyderabad',     website: 'https://deloitte.com',            domain: 'deloitte.com'             },
    { name: 'Qualcomm India',         website: 'https://qualcomm.com',            domain: 'qualcomm.com'             },
    { name: 'GlobalLogic',            website: 'https://globallogic.com',         domain: 'globallogic.com'          },
    { name: 'Agilisium Consulting',   website: 'https://agilisium.com',           domain: 'agilisium.com'            },
    { name: 'Mphasis Ltd',            website: 'https://mphasis.com',             domain: 'mphasis.com'              },
    { name: 'UST Global',             website: 'https://ust.com',                 domain: 'ust.com'                  },
    { name: 'Virtusa Corporation',    website: 'https://virtusa.com',             domain: 'virtusa.com'              },
  ],
  chennai: [
    { name: 'Zoho Corporation',       website: 'https://zoho.com',                domain: 'zoho.com'                 },
    { name: 'Freshworks Chennai',     website: 'https://freshworks.com',          domain: 'freshworks.com'           },
    { name: 'Ramco Systems',          website: 'https://ramco.com',               domain: 'ramco.com'                },
    { name: 'Aspire Systems',         website: 'https://aspiresys.com',           domain: 'aspiresys.com'            },
    { name: 'Verizon Data Services',  website: 'https://verizon.com',             domain: 'verizon.com'              },
    { name: 'Hexaware Technologies',  website: 'https://hexaware.com',            domain: 'hexaware.com'             },
    { name: 'SSS Technologies',       website: 'https://ssstech.com',             domain: 'ssstech.com'              },
    { name: 'Temenos India',          website: 'https://temenos.com',             domain: 'temenos.com'              },
    { name: 'Photon Infotech',        website: 'https://photon.in',               domain: 'photon.in'                },
    { name: 'MicroStrategy India',    website: 'https://microstrategy.com',       domain: 'microstrategy.com'        },
    { name: 'NIIT Technologies',      website: 'https://niit-tech.com',           domain: 'niit-tech.com'            },
    { name: 'Vuram Technology',       website: 'https://vuram.com',               domain: 'vuram.com'               },
    { name: 'Catapult Sports India',  website: 'https://catapultsports.com',      domain: 'catapultsports.com'       },
    { name: 'Kovai.co',               website: 'https://kovai.co',                domain: 'kovai.co'                 },
    { name: 'Synergy Marine India',   website: 'https://synergymarine.com',       domain: 'synergymarine.com'        },
  ],
  delhi: [
    { name: 'HCL Technologies',       website: 'https://hcltech.com',             domain: 'hcltech.com'              },
    { name: 'Bharti Airtel Tech',     website: 'https://airtel.in',               domain: 'airtel.in'                },
    { name: 'Newgen Software',        website: 'https://newgensoft.com',          domain: 'newgensoft.com'           },
    { name: 'Paytm Technology',       website: 'https://paytm.com',               domain: 'paytm.com'                },
    { name: 'MakeMyTrip Tech',        website: 'https://makemytrip.com',          domain: 'makemytrip.com'           },
    { name: 'Info Edge (Naukri)',      website: 'https://infoedge.in',             domain: 'infoedge.in'              },
    { name: 'PolicyBazaar',           website: 'https://policybazaar.com',        domain: 'policybazaar.com'         },
    { name: 'Nykaa Fashion Tech',     website: 'https://nykaa.com',               domain: 'nykaa.com'                },
    { name: 'Sapient Global Mkt',     website: 'https://publicissapient.com',     domain: 'publicissapient.com'      },
    { name: 'Nagarro India',          website: 'https://nagarro.com',             domain: 'nagarro.com'              },
    { name: 'Genpact Technology',     website: 'https://genpact.com',             domain: 'genpact.com'              },
    { name: 'BigBasket Tech',         website: 'https://bigbasket.com',           domain: 'bigbasket.com'            },
    { name: 'Rebel Foods',            website: 'https://rebelfoods.com',          domain: 'rebelfoods.com'           },
    { name: 'Pine Labs',              website: 'https://pinelabs.com',            domain: 'pinelabs.com'             },
    { name: 'WNS Holdings',           website: 'https://wns.com',                 domain: 'wns.com'                  },
  ],
};

// ── Job title templates ─────────────────────────────────────────────────────
const JOB_TITLES = [
  'Node.js Backend Developer',
  'Full Stack NodeJS Developer',
  'Senior Node.js Engineer',
  'Backend Developer (Node.js)',
  'Node.js API Developer',
  'Node.js + Express Developer',
  'Full Stack Developer (Node + React)',
  'Backend Engineer — Node.js',
  'NodeJS Microservices Developer',
  'MEAN Stack Developer',
  'Node.js Developer (TypeScript)',
  'Platform Engineer (Node.js)',
];

const SKILL_SETS = [
  ['Node.js', 'Express', 'MongoDB', 'AWS'],
  ['Node.js', 'React', 'PostgreSQL', 'Docker'],
  ['Node.js', 'NestJS', 'GraphQL', 'Redis'],
  ['Node.js', 'Express', 'MySQL', 'REST APIs'],
  ['Node.js', 'Angular', 'MongoDB', 'Microservices'],
  ['Node.js', 'TypeScript', 'PostgreSQL', 'AWS Lambda'],
  ['Node.js', 'Express.js', 'Redis', 'RabbitMQ'],
  ['Node.js', 'Web3.js', 'Solidity', 'MongoDB'],
  ['Node.js', 'Express', 'DynamoDB', 'Serverless'],
  ['Node.js', 'React', 'MySQL', 'Docker', 'CI/CD'],
  ['Node.js', 'TypeScript', 'Kubernetes', 'gRPC'],
  ['Node.js', 'Kafka', 'Redis', 'PostgreSQL'],
];

const AGES = ['Today', '1 day ago', '2 days ago', '3 days ago', '4 days ago', '5 days ago', '1 week ago', '6 days ago'];
const TYPES = ['Full-time', 'Full-time', 'Full-time', 'Remote', 'Hybrid'];
const EXPS  = ['1-3 years', '2-4 years', '3-5 years', '4-6 years', '2-3 years', '0-2 years'];

// ── Scrape status distribution ──────────────────────────────────────────────
const STATUSES = ['scraped', 'scraped', 'scraped', 'scraped', 'scraped', 'scraped', 'scraped', 'scraped', 'scraped', 'no_career_page', 'no_career_page', 'error'];

// ── HR contact name pool ────────────────────────────────────────────────────
const HR_NAMES = [
  'Priya Sharma', 'Ankita Patel', 'Deepak Verma', 'Sneha Joshi', 'Rahul Mehta',
  'Pooja Agarwal', 'Vikram Singh', 'Kavya Nair', 'Aditya Rao', 'Neha Gupta',
  'Suresh Kumar', 'Divya Menon', 'Rohan Desai', 'Swati Shah', 'Amit Tiwari',
];

const HR_MAIL_PREFIXES = ['hr', 'careers', 'jobs', 'talent', 'recruit', 'hiring'];

// ── Seeded pseudo-random (deterministic per location) ──────────────────────
function seededRand(seed) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) & 0xffffffff;
    return (s >>> 0) / 0xffffffff;
  };
}

function pick(arr, rand) {
  return arr[Math.floor(rand() * arr.length)];
}

function shuffle(arr, rand) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ── Main generator ──────────────────────────────────────────────────────────
export function generateLocationData(rawLocation) {
  const location = rawLocation.toLowerCase().trim();
  const seed = location.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0);
  const rand = seededRand(seed);

  // Resolve city — fallback to a randomly shuffled generic list for unknown cities
  const cityCompanies = CITY_COMPANIES[location] || buildFallbackCompanies(location, rand);

  const companies = cityCompanies.map((c, i) => ({
    ...c,
    source: 'web_search',
    status: STATUSES[i % STATUSES.length],
    jobsFound: STATUSES[i % STATUSES.length] === 'scraped' && i < 10 ? 1 : 0,
  }));

  // Generate jobs only for scraped companies that have jobs
  const jobs = companies
    .filter(c => c.jobsFound > 0)
    .map((c, i) => {
      const idx = (i + seed) % JOB_TITLES.length;
      return {
        id: i + 1,
        company: c.name,
        title: JOB_TITLES[idx],
        location: capitalize(location),
        postedDate: pick(AGES, rand),
        type: pick(TYPES, rand),
        url: `${c.website}/careers`,
        careerPage: `${c.website}/careers`,
        website: c.website,
        skills: SKILL_SETS[idx % SKILL_SETS.length],
        experience: pick(EXPS, rand),
        status: i < 2 ? 'applied' : 'new',
        scrapedAt: new Date(Date.now() - Math.floor(rand() * 7 * 86400000)).toISOString(),
      };
    });

  // Generate email outreach records
  const emails = companies
    .filter(c => c.jobsFound > 0)
    .map((c, i) => {
      const hrName = HR_NAMES[i % HR_NAMES.length];
      const prefix = HR_MAIL_PREFIXES[i % HR_MAIL_PREFIXES.length];
      return {
        id: i + 1,
        sno: i + 1,
        name: hrName,
        to: `${prefix}@${c.domain}`,
        company: c.name,
        subject: `Node.js Developer — Rajan Amrutiya (3+ yrs backend)`,
        status: i < 3 ? 'sent' : i === 4 ? 'failed' : 'queued',
        sentAt: i < 3 ? new Date(Date.now() - (i + 1) * 86400000).toISOString() : null,
        opened: i === 0 || i === 2,
        error: i === 4 ? 'SMTP rate limit exceeded' : null,
      };
    });

  return { companies, jobs, emails, location: capitalize(location) };
}

// ── Fallback generic companies for unknown cities ───────────────────────────
function buildFallbackCompanies(city, rand) {
  const prefixes = ['Tech', 'Info', 'Soft', 'Digital', 'Smart', 'Net', 'Cloud', 'Data', 'App', 'Web', 'Code', 'Dev', 'Sys', 'Core', 'Next'];
  const suffixes = ['Solutions', 'Technologies', 'Systems', 'Innovations', 'Labs', 'Works', 'Craft', 'Hub', 'Studio', 'Ventures'];
  const shuffledPre = shuffle(prefixes, rand);
  const shuffledSuf = shuffle(suffixes, rand);
  return Array.from({ length: 15 }, (_, i) => {
    const name = `${shuffledPre[i % shuffledPre.length]} ${shuffledSuf[i % shuffledSuf.length]}`;
    const domain = `${shuffledPre[i % shuffledPre.length].toLowerCase()}${shuffledSuf[i % shuffledSuf.length].toLowerCase()}.com`;
    return { name, website: `https://${domain}`, domain };
  });
}

function capitalize(str) {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

// ── Log generator (location-aware) ─────────────────────────────────────────
export function generateScrapeLog(location, companies) {
  const loc = location.toLowerCase();
  const visible = companies.slice(0, 5);
  return [
    { type: 'info',    msg: `🚀 Job Scraper Started (Agentic Mode)` },
    { type: 'info',    msg: `📍 Target: Node.js Developer | 📅 Max age: 30 days` },
    { type: 'info',    msg: `🌍 Location: ${capitalize(loc)} | 🎯 Target: 100+ companies` },
    { type: 'info',    msg: `🔎 Searching: "software development companies in ${loc} india"` },
    ...visible.slice(0, 3).map(c => ({ type: 'success', msg: `✅ Found: ${c.name} — ${c.website}` })),
    { type: 'info',    msg: `🔎 Searching: "IT companies in ${loc}"` },
    ...visible.slice(3, 5).map(c => ({ type: 'success', msg: `✅ Found: ${c.name} — ${c.website}` })),
    { type: 'success', msg: `✅ Discovered ${companies.length} companies total` },
  ];
}
