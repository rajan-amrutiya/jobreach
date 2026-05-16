import { useState, useEffect, useRef } from 'react';
import { Send, Eye, Clock, CheckCircle2, XCircle, AlertTriangle, Play, Square, SkipForward, RefreshCw, FileText } from 'lucide-react';
import './Outreach.css';

const STATUS_MAP = {
  sent:   { color: 'emerald', icon: <CheckCircle2 size={14}/>, label: 'Sent'   },
  queued: { color: 'amber',   icon: <Clock size={14}/>,        label: 'Queued' },
  failed: { color: 'rose',    icon: <XCircle size={14}/>,      label: 'Failed' },
};

export default function Outreach() {
  const [log,      setLog]      = useState([]);          // { sno, to, name, sentAt, messageId }
  const [failed,   setFailed]   = useState([]);
  const [sending,  setSending]  = useState(false);
  const [dryRun,   setDryRun]   = useState(false);
  const [start,    setStart]    = useState(0);
  const [limit,    setLimit]    = useState(50);
  const [liveLogs, setLiveLogs] = useState([]);
  const [noFile,   setNoFile]   = useState(false);       // hremailOutreach.json missing?
  const logRef  = useRef(null);
  const esRef   = useRef(null);

  useEffect(() => { loadLog(); }, []);

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [liveLogs]);

  async function loadLog() {
    try {
      const r = await fetch('/api/email/log');
      if (r.ok) {
        const data = await r.json();
        setLog(data.sent   || []);
        setFailed(data.failed || []);
        if (data.lastIndex !== undefined) setStart(data.lastIndex + 1);
      }
    } catch { /* offline */ }
  }

  const addLive = (type, msg) =>
    setLiveLogs(prev => [...prev, {
      type, msg,
      time: new Date().toLocaleTimeString([], { hour:'2-digit', minute:'2-digit', second:'2-digit' }),
    }]);

  function runSend() {
    if (sending) {
      esRef.current?.close();
      setSending(false);
      addLive('warn', '⏹ Outreach stopped by user.');
      return;
    }

    setLiveLogs([]);
    setSending(true);
    addLive('info', `══ ${dryRun ? 'DRY RUN' : 'LIVE SEND'} — limit: ${limit}, start: ${start} ══`);

    fetch('/api/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dryRun, start, limit }),
    }).then(async res => {
      if (!res.ok || !res.body) {
        const err = await res.text();
        addLive('error', `❌ ${err || res.statusText}`);
        setSending(false);
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = '';

      const read = async () => {
        const { done, value } = await reader.read();
        if (done) { setSending(false); await loadLog(); return; }
        buf += decoder.decode(value, { stream: true });
        const parts = buf.split('\n\n');
        buf = parts.pop();
        for (const part of parts) {
          const dataLine = part.split('\n').find(l => l.startsWith('data:'));
          if (dataLine) {
            try {
              const { type, msg } = JSON.parse(dataLine.slice(5));
              addLive(type, msg);
              if (type === 'error' && msg.toLowerCase().includes('no such file')) setNoFile(true);
            } catch { /* ignore */ }
          }
          if (part.startsWith('event: done')) { setSending(false); await loadLog(); return; }
        }
        read();
      };
      read();
    }).catch(err => {
      addLive('error', `❌ Cannot reach backend: ${err.message}`);
      setSending(false);
    });
  }

  const logClass = t => ({ success:'log-success', error:'log-error', warn:'log-warn', info:'log-info' }[t] || 'log-default');

  const totalSent = log.length;
  const totalFail = failed.length;

  return (
    <div className="page-enter outreach-page">

      {noFile && (
        <div style={{background:'rgba(251,191,36,0.08)',border:'1px solid rgba(251,191,36,0.3)',borderRadius:8,padding:'12px 16px',fontSize:'0.83rem',color:'var(--amber)',display:'flex',gap:10,alignItems:'flex-start'}}>
          <AlertTriangle size={15} style={{marginTop:2,flexShrink:0}}/>
          <span>
            <strong>hremailOutreach.json not found.</strong><br/>
            This file holds your personalized HR email list. Create it in the project root with entries like:<br/>
            <code style={{display:'block',marginTop:6,background:'rgba(0,0,0,0.3)',borderRadius:4,padding:'6px 10px',fontSize:'0.75rem'}}>
              {'[{"sno":1,"to":"hr@company.com","name":"HR Name","subject":"Subject","body":"Email body"}]'}
            </code>
          </span>
        </div>
      )}

      {/* Control Bar */}
      <div className="card outreach-controls">
        <div className="oc-stats">
          <div className="oc-stat">
            <CheckCircle2 size={16} style={{color:'var(--emerald)'}}/>
            <span className="ocs-val">{totalSent}</span>
            <span className="ocs-label">Sent Ever</span>
          </div>
          <div className="oc-stat">
            <XCircle size={16} style={{color:'var(--rose)'}}/>
            <span className="ocs-val">{totalFail}</span>
            <span className="ocs-label">Failed</span>
          </div>
          <div className="oc-stat">
            <Eye size={16} style={{color:'var(--violet)'}}/>
            <span className="ocs-val">{log.filter(e=>e.opened).length}</span>
            <span className="ocs-label">Opened</span>
          </div>
          <div className="oc-stat">
            <FileText size={16} style={{color:'var(--cyan)'}}/>
            <span className="ocs-val">{start}</span>
            <span className="ocs-label">Resume Idx</span>
          </div>
        </div>
        <div className="oc-actions">
          <label className="dry-run-toggle">
            <input type="checkbox" checked={dryRun} onChange={e=>setDryRun(e.target.checked)} disabled={sending}/>
            <span>Dry Run</span>
          </label>
          <div className="field-group" style={{minWidth:80}}>
            <label style={{fontSize:'0.72rem',color:'var(--text-muted)',fontWeight:700,textTransform:'uppercase',letterSpacing:'0.05em'}}>Limit</label>
            <input className="input" type="number" value={limit} min={1} max={200}
              onChange={e=>setLimit(+e.target.value)} disabled={sending} style={{width:80}}/>
          </div>
          <div className="field-group" style={{minWidth:80}}>
            <label style={{fontSize:'0.72rem',color:'var(--text-muted)',fontWeight:700,textTransform:'uppercase',letterSpacing:'0.05em'}}>Start</label>
            <input className="input" type="number" value={start} min={0}
              onChange={e=>setStart(+e.target.value)} disabled={sending} style={{width:80}}/>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={loadLog} title="Refresh log">
            <RefreshCw size={13}/>
          </button>
          <button className={`btn ${sending ? 'btn-rose' : 'btn-emerald'}`} onClick={runSend}>
            {sending ? <><Square size={14}/> Stop</> : <><Play size={14}/> {dryRun ? 'Dry Run' : 'Send Emails'}</>}
          </button>
        </div>
      </div>

      <div className="outreach-layout">
        {/* Sent Log Table */}
        <div className="card email-table-card">
          <div className="card-header" style={{marginBottom:14}}>
            <h3>Send Log</h3>
            <div style={{display:'flex',gap:8}}>
              <span className="badge badge-emerald">{totalSent} sent</span>
              {totalFail > 0 && <span className="badge badge-rose">{totalFail} failed</span>}
            </div>
          </div>

          {totalSent === 0 && totalFail === 0 ? (
            <div style={{textAlign:'center',padding:'40px 0',color:'var(--text-muted)',fontSize:'0.85rem',lineHeight:2}}>
              No emails sent yet.<br/>
              <span style={{fontSize:'0.78rem'}}>
                Make sure <code style={{background:'rgba(255,255,255,0.06)',padding:'1px 6px',borderRadius:4}}>hremailOutreach.json</code> and <code style={{background:'rgba(255,255,255,0.06)',padding:'1px 6px',borderRadius:4}}>.env.outreach</code> exist, then click <strong>Send Emails</strong>.
              </span>
            </div>
          ) : (
            <div className="scroll-x">
              <table className="email-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Status</th>
                    <th>Sent At</th>
                  </tr>
                </thead>
                <tbody>
                  {[...log.map(e=>({...e,status:'sent'})), ...failed.map(e=>({...e,status:'failed'}))].map((e,i)=>(
                    <tr key={i} className={`email-row ${e.status}`}>
                      <td className="mono text-muted">{e.sno||i+1}</td>
                      <td className="fw-600">{e.name||'—'}</td>
                      <td className="mono small text-muted">{e.to}</td>
                      <td>
                        <span className={`badge badge-${STATUS_MAP[e.status]?.color}`}>
                          {STATUS_MAP[e.status]?.icon} {STATUS_MAP[e.status]?.label}
                        </span>
                      </td>
                      <td className="mono small text-muted">
                        {e.sentAt||e.at ? new Date(e.sentAt||e.at).toLocaleString([],{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right: Live Log */}
        <div className="outreach-right">
          <div className="card" style={{flex:1}}>
            <div className="card-header" style={{marginBottom:12}}>
              <h3>Session Log</h3>
              {sending && <span className="pulse-dot amber"/>}
            </div>
            <div className="terminal" ref={logRef}>
              {liveLogs.length === 0 && !sending && (
                <div style={{color:'var(--text-muted)',textAlign:'center',padding:'40px 0',lineHeight:2,fontSize:'0.8rem'}}>
                  Press <span style={{color:'var(--emerald)'}}>Send Emails</span> to start outreach.<br/>
                  Use <span style={{color:'var(--cyan)'}}>Dry Run</span> first to preview without sending.
                </div>
              )}
              {liveLogs.map((l,i)=>(
                <div key={i} className="log-line">
                  <span className="log-time">{l.time}</span>
                  <span className={logClass(l.type)}>{l.msg}</span>
                </div>
              ))}
              {sending && <div className="log-line"><span className="log-time">…</span><span className="log-info">▌</span></div>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
