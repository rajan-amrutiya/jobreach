import { useState, useEffect } from 'react';
import { Search, ExternalLink, Clock, MapPin, Briefcase, CheckCircle2, X, RefreshCw, AlertTriangle } from 'lucide-react';
import { useAgent } from '../store/AgentStore';
import './Jobs.css';

const STATUS_COLORS = { new: 'cyan', applied: 'emerald', skipped: 'rose' };

// Strict experience match — same logic as server-side matchesExperience
function matchExpClient(expStr, userYears) {
  if (!userYears || !expStr) return true;
  const s = expStr.toLowerCase().trim();
  if (s.includes('fresher') || s.includes('entry level')) return userYears <= 1;
  const plusMatch = s.match(/(\d+)\s*\+/);
  if (plusMatch) return userYears >= parseInt(plusMatch[1]);
  const rangeMatch = s.match(/(\d+)\s*[-–to]+\s*(\d+)/);
  if (rangeMatch) {
    const min = parseInt(rangeMatch[1]);
    const max = parseInt(rangeMatch[2]);
    return userYears >= min && userYears <= max;
  }
  const singleMatch = s.match(/(\d+)\s*(?:yrs?|years?)/);
  if (singleMatch) return userYears === parseInt(singleMatch[1]);
  return true;
}

export default function Jobs() {
  const { jobs: storeJobs, refreshJobs, lastLoc, config } = useAgent();
  const [search,    setSearch]    = useState('');
  const [filterSt,  setFilterSt]  = useState('all');
  const [filterTyp, setFilterTyp] = useState('all');
  const [filterExp, setFilterExp] = useState(config?.experienceYears ?? '');
  const [jobs,      setJobs]      = useState([]);
  const [detail,    setDetail]    = useState(null);
  const [loading,   setLoading]   = useState(false);
  const [error,     setError]     = useState(null);

  /* Load jobs on mount and whenever store updates after a pipeline run */
  useEffect(() => {
    loadJobs();
  }, [storeJobs]);

  async function loadJobs() {
    setLoading(true);
    setError(null);
    try {
      const r = await fetch('/api/jobs');
      if (!r.ok) throw new Error(`API error: ${r.status}`);
      const data = await r.json();
      setJobs(data);
      setDetail(null);
      setSearch('');
    } catch (e) {
      // Fallback to store jobs if backend not running
      if (storeJobs.length > 0) {
        setJobs(storeJobs);
      } else {
        setError(e.message);
      }
    } finally {
      setLoading(false);
    }
  }

  const filtered = jobs.filter(j => {
    const q      = search.toLowerCase();
    const matchQ = !q || j.title?.toLowerCase().includes(q) || j.company?.toLowerCase().includes(q)
                      || (j.skills || []).some(s => s.toLowerCase().includes(q));
    const matchS   = filterSt  === 'all' || j.status === filterSt;
    const matchT   = filterTyp === 'all' || j.type   === filterTyp;
    const matchExp = !filterExp || matchExpClient(j.experience, Number(filterExp));
    return matchQ && matchS && matchT && matchExp;
  });

  const markApplied = (id) => setJobs(prev => prev.map(j => j.id === id ? { ...j, status: 'applied' } : j));
  const markSkipped = (id) => setJobs(prev => prev.map(j => j.id === id ? { ...j, status: 'skipped' } : j));

  const currentLoc = lastLoc || (jobs[0]?.location) || 'No run yet';

  return (
    <div className="page-enter jobs-page">
      {/* Toolbar */}
      <div className="toolbar card">
        <div className="search-wrap">
          <Search size={15} className="search-icon" />
          <input className="input search-input"
            placeholder="Search title, company or skill…"
            value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <div className="toolbar-filters">
          <select className="input select-sm" value={filterSt} onChange={e => setFilterSt(e.target.value)}>
            <option value="all">All Status</option>
            <option value="new">New</option>
            <option value="applied">Applied</option>
            <option value="skipped">Skipped</option>
          </select>
          <select className="input select-sm" value={filterTyp} onChange={e => setFilterTyp(e.target.value)}>
            <option value="all">All Types</option>
            <option value="Full-time">Full-time</option>
            <option value="Remote">Remote</option>
          </select>
          <input
            className="input select-sm"
            type="number" min={0} max={30}
            placeholder="My exp yrs"
            value={filterExp}
            onChange={e => setFilterExp(e.target.value)}
            title="Filter jobs matching your experience years"
            style={{ width: 100 }}
          />
        </div>
        <div className="toolbar-stats">
          <span className="badge badge-violet">📍 {currentLoc}</span>
          <span className="badge badge-cyan">{filtered.length} jobs</span>
          <span className="badge badge-emerald">{jobs.filter(j => j.status === 'applied').length} applied</span>
          <button className="btn btn-ghost btn-sm" onClick={loadJobs} disabled={loading} title="Refresh">
            <RefreshCw size={13} className={loading ? 'spin' : ''} />
          </button>
        </div>
      </div>

      {/* Error state */}
      {error && (
        <div className="jobs-notice error-notice">
          <AlertTriangle size={16} />
          <span>{error} — Start the backend with <code>node server.js</code>, then run the pipeline.</span>
        </div>
      )}

      {/* Empty after run */}
      {!loading && !error && jobs.length === 0 && (
        <div className="jobs-notice info-notice">
          <Briefcase size={16} />
          <span>No jobs yet — go to <strong>AI Pipeline</strong>, set a location and click <strong>Run Agent</strong> to scrape real jobs.</span>
        </div>
      )}

      <div className="jobs-layout">
        {/* Job Cards Grid */}
        <div className="jobs-grid">
          {loading && Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="job-card skeleton-card">
              <div className="skeleton" style={{ height: 36, width: 36, borderRadius: 8, marginBottom: 12 }} />
              <div className="skeleton" style={{ height: 14, width: '80%', marginBottom: 8 }} />
              <div className="skeleton" style={{ height: 12, width: '60%' }} />
            </div>
          ))}

          {!loading && filtered.length === 0 && jobs.length > 0 && (
            <div className="empty-state">
              <Briefcase size={40} style={{ color: 'var(--text-muted)', marginBottom: 12 }} />
              <p>No jobs match your filters</p>
            </div>
          )}

          {!loading && filtered.map(job => (
            <div
              key={job.id}
              className={`job-card ${detail?.id === job.id ? 'selected' : ''}`}
              onClick={() => setDetail(job)}
            >
              <div className="jc-header">
                <div className="jc-logo">{(job.company || '?')[0]}</div>
                <div>
                  <div className="jc-company">{job.company}</div>
                  <div className="jc-posted"><Clock size={11} /> {job.postedDate}</div>
                </div>
                <span className={`badge badge-${STATUS_COLORS[job.status] || 'cyan'}`}>{job.status}</span>
              </div>
              <h4 className="jc-title">{job.title}</h4>
              <div className="jc-meta">
                <span><MapPin size={12} />{job.location}</span>
                <span><Briefcase size={12} />{job.type}</span>
                {job.experience
                  ? <span>🎓 {job.experience}</span>
                  : <span style={{ color: 'var(--muted)' }}>🎓 Exp unknown</span>}
                {job.source && job.source !== 'Unknown' && (
                  <span style={{ color: 'var(--muted)', fontSize: '0.68rem' }}>via {job.source}</span>
                )}
              </div>
              <div className="jc-skills">
                {(job.skills || []).slice(0, 4).map(s => <span key={s} className="tag">{s}</span>)}
                {(job.skills || []).length > 4 && <span className="tag">+{job.skills.length - 4}</span>}
              </div>
              <div className="jc-actions">
                {job.status !== 'applied' && (
                  <button className="btn btn-emerald btn-sm"
                    onClick={e => { e.stopPropagation(); markApplied(job.id); }}>
                    <CheckCircle2 size={13} /> Mark Applied
                  </button>
                )}
                <a href={job.url} target="_blank" rel="noreferrer"
                  className="btn btn-ghost btn-sm" onClick={e => e.stopPropagation()}>
                  <ExternalLink size={13} /> Open
                </a>
                {job.status !== 'skipped' && (
                  <button className="btn btn-ghost btn-sm"
                    onClick={e => { e.stopPropagation(); markSkipped(job.id); }}>
                    <X size={13} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Detail Panel */}
        {detail && (
          <div className="job-detail card">
            <div className="detail-header">
              <div className="jc-logo large">{(detail.company || '?')[0]}</div>
              <button className="icon-close" onClick={() => setDetail(null)}><X size={18} /></button>
            </div>
            <h2 className="detail-title">{detail.title}</h2>
            <div className="detail-company">{detail.company}</div>
            <div className="detail-meta">
              <span className={`badge badge-${STATUS_COLORS[detail.status] || 'cyan'}`}>{detail.status}</span>
              <span className="badge badge-violet">{detail.type}</span>
            </div>
            <div className="divider" />
            <div className="detail-section">
              <div className="detail-row"><MapPin size={14} /><span>{detail.location}</span></div>
              <div className="detail-row"><Clock size={14} /><span>Posted {detail.postedDate}</span></div>
              {detail.experience && <div className="detail-row"><Briefcase size={14} /><span>{detail.experience}</span></div>}
            </div>
            <div className="divider" />
            <div className="detail-label">Skills</div>
            <div className="detail-skills">
              {(detail.skills || []).map(s => <span key={s} className="badge badge-cyan">{s}</span>)}
            </div>
            <div className="divider" />
            <div className="detail-label">Career Page</div>
            <a href={detail.careerPage || detail.url} target="_blank" rel="noreferrer" className="detail-link">
              <ExternalLink size={12} /> {detail.careerPage || detail.url}
            </a>
            <div className="detail-label" style={{ marginTop: 16 }}>Scraped At</div>
            <div className="mono" style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              {detail.scrapedAt ? new Date(detail.scrapedAt).toLocaleString() : '—'}
            </div>
            <div className="detail-actions">
              {detail.status !== 'applied' && (
                <button className="btn btn-emerald" style={{ flex: 1 }}
                  onClick={() => { markApplied(detail.id); setDetail({ ...detail, status: 'applied' }); }}>
                  <CheckCircle2 size={15} /> Mark Applied
                </button>
              )}
              <a href={detail.url} target="_blank" rel="noreferrer" className="btn btn-primary" style={{ flex: 1 }}>
                <ExternalLink size={15} /> Apply Now
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
