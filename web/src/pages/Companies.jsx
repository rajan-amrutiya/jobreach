import { useState, useEffect } from 'react';
import { ExternalLink, CheckCircle2, AlertTriangle, Globe, Search, RefreshCw, Briefcase } from 'lucide-react';
import { useAgent } from '../store/AgentStore';
import './Companies.css';

const STATUS_INFO = {
  scraped:        { color: 'emerald', label: 'Scraped',        icon: <CheckCircle2 size={12}/> },
  no_career_page: { color: 'amber',   label: 'No Career Page', icon: <AlertTriangle size={12}/> },
  error:          { color: 'rose',    label: 'Error',          icon: <AlertTriangle size={12}/> },
};

export default function Companies() {
  const { companies: storeCompanies, refreshCompanies, lastLoc } = useAgent();
  const [companies, setCompanies] = useState([]);
  const [loading,   setLoading]   = useState(false);
  const [error,     setError]     = useState(null);
  const [search,    setSearch]    = useState('');

  useEffect(() => { load(); }, [storeCompanies]);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const r = await fetch('/api/companies');
      if (!r.ok) throw new Error(`API error: ${r.status}`);
      const data = await r.json();
      setCompanies(data);
    } catch (e) {
      if (storeCompanies.length > 0) setCompanies(storeCompanies);
      else setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  const filtered = companies.filter(c =>
    !search || c.name?.toLowerCase().includes(search.toLowerCase()) || c.domain?.toLowerCase().includes(search.toLowerCase())
  );

  const scraped  = companies.filter(c => c.status === 'scraped').length;
  const noCareer = companies.filter(c => c.status === 'no_career_page').length;
  const errored  = companies.filter(c => c.status === 'error').length;
  const withJobs = companies.filter(c => c.jobsFound > 0).length;
  const locLabel = lastLoc || (companies[0]?.location) || 'No run yet';

  return (
    <div className="page-enter companies-page">
      <div className="co-stats">
        <div className="stat-card cyan">
          <div className="stat-icon cyan"><Globe size={18}/></div>
          <div className="stat-value gradient-text">{companies.length}</div>
          <div className="stat-label">Discovered</div>
        </div>
        <div className="stat-card emerald">
          <div className="stat-icon emerald"><CheckCircle2 size={18}/></div>
          <div className="stat-value" style={{color:'var(--emerald)'}}>{scraped}</div>
          <div className="stat-label">Scraped</div>
        </div>
        <div className="stat-card violet">
          <div className="stat-icon violet"><Briefcase size={18}/></div>
          <div className="stat-value" style={{color:'var(--violet)'}}>{withJobs}</div>
          <div className="stat-label">With Jobs</div>
        </div>
        <div className="stat-card amber">
          <div className="stat-icon amber"><AlertTriangle size={18}/></div>
          <div className="stat-value" style={{color:'var(--amber)'}}>{noCareer + errored}</div>
          <div className="stat-label">No Match / Error</div>
        </div>
      </div>

      {error && (
        <div style={{background:'rgba(251,113,133,0.07)',border:'1px solid rgba(251,113,133,0.25)',borderRadius:8,padding:'12px 16px',fontSize:'0.83rem',color:'var(--rose)',display:'flex',gap:10,alignItems:'center'}}>
          <AlertTriangle size={15}/> {error} — run <code style={{background:'rgba(251,113,133,0.12)',padding:'1px 6px',borderRadius:4}}>node server.js</code> then trigger the pipeline.
        </div>
      )}

      {!loading && companies.length === 0 && !error && (
        <div style={{background:'var(--blue-bg)',border:'1px solid rgba(0,122,255,0.2)',borderRadius:8,padding:'12px 16px',fontSize:'0.83rem',color:'var(--blue)',display:'flex',gap:10,alignItems:'center'}}>
          <Globe size={15}/> No companies yet — go to <strong style={{margin:'0 4px'}}>AI Pipeline</strong> and run the agent first.
        </div>
      )}

      <div className="card" style={{padding:'20px 24px'}}>
        <div className="card-header" style={{marginBottom:16}}>
          <h3>Discovered Companies</h3>
          <div style={{display:'flex',gap:8,alignItems:'center',flexWrap:'wrap'}}>
            <div style={{position:'relative'}}>
              <Search size={13} style={{position:'absolute',left:9,top:'50%',transform:'translateY(-50%)',color:'var(--text-muted)',pointerEvents:'none'}}/>
              <input className="input" style={{paddingLeft:30,width:180,fontSize:'0.8rem'}}
                placeholder="Filter companies…" value={search} onChange={e=>setSearch(e.target.value)}/>
            </div>
            <span className="badge badge-violet">📍 {locLabel}</span>
            <span className="badge badge-cyan">{filtered.length} total</span>
            <button className="btn btn-ghost btn-sm" onClick={load} disabled={loading} title="Refresh">
              <RefreshCw size={13} className={loading?'spin':''}/>
            </button>
          </div>
        </div>

        {loading ? (
          <div className="co-grid">
            {Array.from({length:12}).map((_,i)=>(
              <div key={i} className="co-card" style={{opacity:0.5}}>
                <div style={{display:'flex',gap:10,alignItems:'center'}}>
                  <div className="skeleton" style={{width:36,height:36,borderRadius:8,flexShrink:0}}/>
                  <div style={{flex:1}}>
                    <div className="skeleton" style={{height:13,width:'70%',marginBottom:6}}/>
                    <div className="skeleton" style={{height:10,width:'50%'}}/>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="co-grid">
            {filtered.map((c,i)=>{
              const si = STATUS_INFO[c.status] || STATUS_INFO.scraped;
              return (
                <div key={i} className={`co-card status-${c.status}`}>
                  <div className="co-header">
                    <div className="co-logo">{(c.name||'?')[0]}</div>
                    <div>
                      <div className="co-name">{c.name}</div>
                      <a href={c.website} target="_blank" rel="noreferrer" className="co-url"
                        onClick={e=>e.stopPropagation()}>
                        <ExternalLink size={10}/> {c.domain||c.website}
                      </a>
                    </div>
                    <span className={`badge badge-${si.color}`}>{si.icon} {si.label}</span>
                  </div>
                  <div className="co-footer">
                    <span className="tag">via {(c.source||'web_search').replace('_',' ')}</span>
                    {c.jobsFound > 0
                      ? <span className="badge badge-cyan">💼 {c.jobsFound} job{c.jobsFound>1?'s':''}</span>
                      : <span className="tag">0 jobs matched</span>}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
