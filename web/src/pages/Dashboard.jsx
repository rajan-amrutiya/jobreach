import { useEffect, useState } from 'react';
import { Briefcase, Mail, Building2, TrendingUp, Cpu, ArrowRight, Clock, CheckCircle2, RefreshCw } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { useAgent } from '../store/AgentStore';
import { safeJson } from '../lib/api';
import './Dashboard.css';

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="chart-tooltip">
      <p className="ct-label">{label}</p>
      {payload.map(p => (
        <p key={p.name} style={{ color: p.color }}>
          {p.name === 'jobs' ? '💼' : '📧'} {p.value} {p.name}
        </p>
      ))}
    </div>
  );
};

export default function Dashboard({ onNavigate }) {
  const { jobs, refreshJobs, refreshCompanies, companies, lastLoc } = useAgent();
  const [emailLog,  setEmailLog]  = useState({ sent: [], failed: [] });
  const [apiStatus, setApiStatus] = useState(null);
  const [loading,   setLoading]   = useState(true);

  useEffect(() => { loadAll(); }, []);

  async function loadAll() {
    setLoading(true);
    const [statusRes, emailRes] = await Promise.allSettled([
      safeJson('/api/status'),
      safeJson('/api/email/log'),
    ]);
    setApiStatus(statusRes.status === 'fulfilled');
    if (emailRes.status === 'fulfilled') setEmailLog(emailRes.value);
    await refreshJobs();
    await refreshCompanies();
    setLoading(false);
  }

  const sentEmails = emailLog.sent?.length  || 0;
  const failEmails = emailLog.failed?.length || 0;
  const newJobs    = jobs.filter(j => j.status === 'new').length;
  const applied    = jobs.filter(j => j.status === 'applied').length;
  const withJobs   = companies.filter(c => c.jobsFound > 0).length;

  const chartData = (() => {
    const days = ['Mon','Tue','Wed','Thu','Fri','Sat','Today'];
    const base = days.map(d => ({ day: d, jobs: 0, emails: 0 }));
    jobs.forEach((_, i) => { base[Math.min(6, Math.floor(i * 7 / Math.max(jobs.length, 1)))].jobs++; });
    (emailLog.sent || []).forEach((_, i) => { base[Math.min(6, i % 7)].emails++; });
    return base;
  })();

  const recentJobs   = [...jobs].sort((a,b) => new Date(b.scrapedAt||0) - new Date(a.scrapedAt||0)).slice(0,4);
  const recentEmails = (emailLog.sent || []).slice(-3).reverse();

  return (
    <div className="page-enter">
      {/* Hero */}
      <div className="hero-banner">
        <div className="hero-content">
          <div className="hero-badge">
            <span className={`pulse-dot ${apiStatus === false ? 'rose' : 'cyan'}`}/>
            <span>{apiStatus === false ? 'Backend Offline' : apiStatus === true ? 'Agentic AI · Live' : 'Connecting…'}</span>
          </div>
          <h1>Your AI job hunter is <span className="gradient-text">working 24/7</span></h1>
          <p>Real scraper · Career page detection · Node.js job extraction · Personalized outreach</p>
          <div className="hero-actions">
            <button className="btn btn-primary" onClick={() => onNavigate('pipeline')}>
              <Cpu size={16}/> Run Pipeline <ArrowRight size={16}/>
            </button>
            <button className="btn btn-ghost" onClick={() => onNavigate('jobs')}>
              {jobs.length > 0 ? `Browse ${jobs.length} Jobs` : 'Browse Jobs'}
            </button>
            <button className="btn btn-ghost btn-sm" onClick={loadAll} title="Refresh">
              <RefreshCw size={14} className={loading ? 'spin' : ''}/>
            </button>
          </div>
          {apiStatus === false && (
            <div style={{marginTop:12,fontSize:'0.78rem',color:'var(--rose)',background:'rgba(251,113,133,0.08)',border:'1px solid rgba(251,113,133,0.2)',borderRadius:6,padding:'8px 14px',display:'inline-flex',gap:8,alignItems:'center'}}>
              ⚠️ Start the backend:&nbsp;<code style={{background:'rgba(0,0,0,0.3)',padding:'2px 7px',borderRadius:4}}>node server.js</code>&nbsp;then refresh
            </div>
          )}
        </div>
        <div className="hero-visual">
          <div className="orbit-ring">
            <div className="orbit-icon orbit-1">🔍</div>
            <div className="orbit-icon orbit-2">🗺️</div>
            <div className="orbit-icon orbit-3">📄</div>
            <div className="orbit-icon orbit-4">📧</div>
            <div className="orbit-center"><Cpu size={28}/></div>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="stats-grid">
        <div className="stat-card cyan">
          <div className="stat-icon cyan"><Briefcase size={18}/></div>
          <div className="stat-value gradient-text">{loading ? '…' : jobs.length}</div>
          <div className="stat-label">Jobs Scraped</div>
          <div className="stat-footer"><TrendingUp size={12}/> <span>{newJobs} new</span></div>
        </div>
        <div className="stat-card violet">
          <div className="stat-icon violet"><Building2 size={18}/></div>
          <div className="stat-value" style={{color:'var(--violet)'}}>{loading ? '…' : companies.length}</div>
          <div className="stat-label">Companies Found</div>
          <div className="stat-footer"><Clock size={12}/> <span>{withJobs} with jobs</span></div>
        </div>
        <div className="stat-card emerald">
          <div className="stat-icon emerald"><Mail size={18}/></div>
          <div className="stat-value" style={{color:'var(--emerald)'}}>{loading ? '…' : sentEmails}</div>
          <div className="stat-label">Emails Sent</div>
          <div className="stat-footer"><CheckCircle2 size={12}/> <span>{failEmails} failed</span></div>
        </div>
        <div className="stat-card amber">
          <div className="stat-icon amber"><CheckCircle2 size={18}/></div>
          <div className="stat-value" style={{color:'var(--amber)'}}>{loading ? '…' : applied}</div>
          <div className="stat-label">Applied</div>
          <div className="stat-footer"><ArrowRight size={12}/> <span>{lastLoc || 'No run yet'}</span></div>
        </div>
      </div>

      {/* Chart + Details */}
      <div className="dash-grid">
        <div className="card dash-chart">
          <div className="card-header">
            <h3>Activity Summary</h3>
            <span className="badge badge-cyan">session</span>
          </div>
          <div style={{marginTop:16,height:200}}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{top:5,right:5,left:-20,bottom:0}}>
                <defs>
                  <linearGradient id="gCyan" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor="#38bdf8" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#38bdf8" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="gViolet" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor="#818cf8" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#818cf8" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <XAxis dataKey="day" tick={{fill:'#64748b',fontSize:11}} axisLine={false} tickLine={false}/>
                <YAxis tick={{fill:'#64748b',fontSize:11}} axisLine={false} tickLine={false}/>
                <Tooltip content={<CustomTooltip/>}/>
                <Area type="monotone" dataKey="jobs"   stroke="#38bdf8" fill="url(#gCyan)"   strokeWidth={2} dot={false}/>
                <Area type="monotone" dataKey="emails" stroke="#818cf8" fill="url(#gViolet)" strokeWidth={2} dot={false}/>
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="chart-legend">
            <span><span className="legend-dot" style={{background:'var(--cyan)'}}/>Jobs scraped</span>
            <span><span className="legend-dot" style={{background:'var(--violet)'}}/>Emails sent</span>
          </div>
        </div>

        <div className="card pipeline-status-card">
          <div className="card-header">
            <h3>Pipeline Steps</h3>
            <button className="btn btn-ghost btn-sm" onClick={() => onNavigate('pipeline')}>
              Run <ArrowRight size={13}/>
            </button>
          </div>
          <div className="pipeline-steps-mini">
            {[
              { icon:'🔍', label:'Web Discovery',    done: companies.length > 0 },
              { icon:'🗺️', label:'Career Page Hunt', done: companies.filter(c=>c.status==='scraped').length > 0 },
              { icon:'📄', label:'Job Extraction',   done: jobs.length > 0 },
              { icon:'🔎', label:'Relevance Filter', done: jobs.length > 0 },
              { icon:'📧', label:'HR Outreach',      done: sentEmails > 0 },
            ].map((s,i) => (
              <div key={i} className={`mini-step ${s.done?'done':''}`}>
                <div className="mini-step-icon">{s.icon}</div>
                <div className="mini-step-label">{s.label}</div>
                <div className="mini-step-status">
                  {s.done ? <CheckCircle2 size={14} style={{color:'var(--emerald)'}}/>
                           : <span className="mini-dot"/>}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3>Latest Jobs Found</h3>
            <button className="btn btn-ghost btn-sm" onClick={() => onNavigate('jobs')}>
              View all <ArrowRight size={13}/>
            </button>
          </div>
          <div className="recent-list">
            {recentJobs.length === 0
              ? <div style={{color:'var(--text-muted)',fontSize:'0.82rem',textAlign:'center',padding:'20px 0'}}>
                  Run the pipeline to see real jobs here
                </div>
              : recentJobs.map((job,i) => (
                <div key={i} className="recent-job">
                  <div className="rj-logo">{(job.company||'?')[0]}</div>
                  <div className="rj-info">
                    <div className="rj-title">{job.title}</div>
                    <div className="rj-meta">{job.company} · {job.postedDate}</div>
                  </div>
                  <span className={`badge badge-${job.status==='applied'?'emerald':job.status==='skipped'?'rose':'cyan'}`}>
                    {job.status}
                  </span>
                </div>
              ))
            }
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3>Recent Outreach</h3>
            <button className="btn btn-ghost btn-sm" onClick={() => onNavigate('outreach')}>
              View all <ArrowRight size={13}/>
            </button>
          </div>
          <div className="recent-list">
            {recentEmails.length === 0
              ? <div style={{color:'var(--text-muted)',fontSize:'0.82rem',textAlign:'center',padding:'20px 0'}}>
                  No emails sent yet
                </div>
              : recentEmails.map((e,i) => (
                <div key={i} className="recent-email">
                  <div className="email-status-icon sent"><CheckCircle2 size={16}/></div>
                  <div className="rj-info">
                    <div className="rj-title">{e.name || e.to}</div>
                    <div className="rj-meta">
                      {e.to} · {e.sentAt ? new Date(e.sentAt).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}) : '—'}
                    </div>
                  </div>
                </div>
              ))
            }
          </div>
        </div>
      </div>
    </div>
  );
}
