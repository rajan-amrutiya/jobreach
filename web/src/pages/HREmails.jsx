import { useState, useEffect, useRef } from 'react';
import {
  Mail, Plus, Trash2, Play, Square, RefreshCw,
  CheckCircle2, XCircle, Clock, Upload, Download,
  AlertTriangle, Send, Eye, FileText, Sparkles,
  ChevronDown, ChevronUp, Save, RotateCcw
} from 'lucide-react';
import { safeJson } from '../lib/api';
import './HREmails.css';

const STATUS = {
  sent:   { color:'emerald', icon:<CheckCircle2 size={13}/>, label:'Sent'   },
  failed: { color:'rose',    icon:<XCircle size={13}/>,      label:'Failed' },
  queued: { color:'amber',   icon:<Clock size={13}/>,        label:'Queued' },
};

const DEFAULT_SUBJECT = 'Application – [Your Role] | [X]+ Years Experience';
const DEFAULT_BODY = `Hi Hiring Team,

I am writing to express my interest in any open [Your Target Role] positions at your organization.

Here's a quick summary of my experience:

  • [X]+ years of experience with [Your Tech Stack]
  • [Key Achievement 1]
  • [Key Achievement 2]
  • [Key Achievement 3]

I've attached my resume for your review and would be happy to connect at your convenience.

Best regards,
[Your Name]
[Your Phone]
[Your Email]
[Your Website]
[Your LinkedIn]`;

export default function HREmails() {
  // Email list state
  const [emailList,  setEmailList]  = useState([]);
  const [sendLog,    setSendLog]    = useState({ sent:[], failed:[], lastIndex:0 });
  const [loading,    setLoading]    = useState(true);
  const [sending,    setSending]    = useState(false);
  const [dryRun,     setDryRun]     = useState(false);  // default = ready to send
  const [limit,      setLimit]      = useState(50);
  const [liveLogs,   setLiveLogs]   = useState([]);
  const [addText,    setAddText]    = useState('');
  const [search,     setSearch]     = useState('');
  const [error,      setError]      = useState(null);

  // Template state
  const [subject,       setSubject]       = useState(DEFAULT_SUBJECT);
  const [body,          setBody]          = useState(DEFAULT_BODY);
  const [templateSaved, setTemplateSaved] = useState(false);
  const [tplOpen,       setTplOpen]       = useState(false);

  // Discover state
  const [discovering, setDiscovering] = useState(false);
  const [discoverResult, setDiscoverResult] = useState(null);

  const logRef = useRef(null);
  const stopRef = useRef(false);

  useEffect(() => { loadEmails(); loadTemplate(); }, []);
  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [liveLogs]);

  /* ── Loaders ──────────────────────────────────────────────────────────────── */
  async function loadEmails() {
    setLoading(true); setError(null);
    try {
      const data = await safeJson('/api/hr-emails');
      setEmailList(data.emails || []);
      setSendLog(data.sendLog || { sent:[], failed:[], lastIndex:0 });
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }

  async function loadTemplate() {
    try {
      const tpl = await safeJson('/api/email/template');
      if (tpl.subject) setSubject(tpl.subject);
      if (tpl.body)    setBody(tpl.body);
    } catch { /* use defaults */ }
  }

  /* ── Template save ────────────────────────────────────────────────────────── */
  async function saveTemplate() {
    try {
      await fetch('/api/email/template', {
        method: 'POST',
        headers: { 'Content-Type':'application/json' },
        body: JSON.stringify({ subject, body }),
      });
      setTemplateSaved(true);
      setTimeout(() => setTemplateSaved(false), 2500);
    } catch (e) { setError(e.message); }
  }

  function resetTemplate() {
    setSubject(DEFAULT_SUBJECT);
    setBody(DEFAULT_BODY);
  }

  /* ── Discover HR emails from scraped companies ────────────────────────────── */
  async function discoverEmails() {
    setDiscovering(true); setDiscoverResult(null); setLiveLogs([]);
    addLog('info', '🔍 Starting domain discovery from scraped job companies…');

    fetch('/api/hr-emails/discover', { method: 'POST' }).then(async res => {
      if (!res.ok || !res.body) {
        addLog('error', `❌ ${res.statusText}`); setDiscovering(false); return;
      }
      const reader  = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = '';

      const pump = async () => {
        const { done, value } = await reader.read();
        if (done) { setDiscovering(false); await loadEmails(); return; }
        buf += decoder.decode(value, { stream: true });
        const parts = buf.split('\n\n');
        buf = parts.pop();
        for (const part of parts) {
          if (part.startsWith('event: done')) {
            const dl = part.split('\n').find(l => l.startsWith('data:'));
            if (dl) {
              try {
                const data = JSON.parse(dl.slice(5));
                setDiscoverResult(data);
              } catch { /**/ }
            }
            setDiscovering(false); await loadEmails(); return;
          }
          const dl = part.split('\n').find(l => l.startsWith('data:'));
          if (dl) {
            try { const { type, msg } = JSON.parse(dl.slice(5)); addLog(type, msg); } catch { /**/ }
          }
        }
        pump();
      };
      pump();
    }).catch(err => {
      addLog('error', `❌ Cannot reach backend: ${err.message}`);
      setDiscovering(false);
    });
  }

  /* ── Add emails manually ──────────────────────────────────────────────────── */
  async function addEmails() {
    const raw = addText.trim();
    if (!raw) return;
    const lines = raw.split(/[\n,;]+/).map(e=>e.trim()).filter(e=>e.includes('@'));
    if (!lines.length) return;
    try {
      await fetch('/api/hr-emails/add', {
        method: 'POST',
        headers: { 'Content-Type':'application/json' },
        body: JSON.stringify({ emails: lines }),
      });
      setAddText(''); await loadEmails();
    } catch (e) { setError(e.message); }
  }

  async function removeEmail(email) {
    try {
      await fetch('/api/hr-emails', {
        method: 'DELETE',
        headers: { 'Content-Type':'application/json' },
        body: JSON.stringify({ email }),
      });
      await loadEmails();
    } catch (e) { setError(e.message); }
  }

  function handleImport(e) {
    const file = e.target.files[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => setAddText(ev.target.result);
    reader.readAsText(file);
    e.target.value = '';
  }

  function exportEmails() {
    const blob = new Blob([emailList.map(e=>e.email).join('\n')], { type:'text/plain' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = 'hr_emails.txt'; a.click();
  }

  /* ── Log helpers ──────────────────────────────────────────────────────────── */
  const addLog = (type, msg) =>
    setLiveLogs(prev => [...prev, {
      type, msg,
      time: new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit',second:'2-digit'}),
    }]);
  const logClass = t => ({success:'log-success',error:'log-error',warn:'log-warn',info:'log-info'}[t]||'log-default');

  /* ── Send emails ──────────────────────────────────────────────────────────── */
  function runSend() {
    if (sending) { stopRef.current = true; setSending(false); return; }
    if (emailList.length === 0) { setError('No emails in list. Add some first.'); return; }
    stopRef.current = false;
    setLiveLogs([]);
    setSending(true);

    const resumeIdx = sendLog.lastIndex || 0;
    const queuedCount = emailList.filter(e=>e.status==='queued').length;
    const sentCount   = emailList.filter(e=>e.status==='sent').length;

    addLog('info', `══════════════════════════════════════════════════════`);
    addLog(dryRun ? 'info' : 'success', ` Mode    : ${dryRun ? '🔵 DRY RUN (nothing sent)' : '🔴 LIVE SEND'}`);
    addLog('info', ` Total   : ${emailList.length} in pool`);
    addLog('info', ` Queued  : ${queuedCount} unsent  ·  Already sent: ${sentCount}`);
    addLog('info', ` Session : limit ${limit}  ·  resume at index ${resumeIdx}`);
    addLog('info', ` Subject : ${subject}`);
    addLog('info', `══════════════════════════════════════════════════════`);

    fetch('/api/email/send', {
      method: 'POST',
      headers: { 'Content-Type':'application/json' },
      body: JSON.stringify({ dryRun, start: resumeIdx, limit }),
    }).then(async res => {
      if (!res.ok || !res.body) {
        addLog('error', `❌ ${res.statusText}`); setSending(false); return;
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = '';

      const pump = async () => {
        if (stopRef.current) { reader.cancel(); setSending(false); await loadEmails(); return; }
        const { done, value } = await reader.read();
        if (done) { setSending(false); await loadEmails(); return; }
        buf += decoder.decode(value, { stream:true });
        const parts = buf.split('\n\n');
        buf = parts.pop();
        for (const part of parts) {
          if (part.startsWith('event: done')) { setSending(false); await loadEmails(); return; }
          const dl = part.split('\n').find(l=>l.startsWith('data:'));
          if (dl) {
            try { const { type, msg } = JSON.parse(dl.slice(5)); addLog(type, msg); } catch { /**/ }
          }
        }
        pump();
      };
      pump();
    }).catch(err => {
      addLog('error', `❌ Cannot reach backend: ${err.message}`);
      setSending(false);
    });
  }

  /* ── Computed ─────────────────────────────────────────────────────────────── */
  const sentCount   = emailList.filter(e=>e.status==='sent').length;
  const queuedCount = emailList.filter(e=>e.status==='queued').length;
  const failedCount = emailList.filter(e=>e.status==='failed').length;
  const filtered    = emailList.filter(e => !search || e.email.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="page-enter hr-emails-page">

      {/* ── Top Stats Bar ───────────────────────────────────────────────────── */}
      <div className="card hr-stats-bar">
        <div className="hr-stat"><Mail size={16} style={{color:'var(--cyan)'}}/> <span className="hr-stat-val">{emailList.length}</span> <span className="hr-stat-label">Total</span></div>
        <div className="hr-stat"><CheckCircle2 size={16} style={{color:'var(--emerald)'}}/> <span className="hr-stat-val">{sentCount}</span> <span className="hr-stat-label">Sent</span></div>
        <div className="hr-stat"><Clock size={16} style={{color:'var(--amber)'}}/> <span className="hr-stat-val">{queuedCount}</span> <span className="hr-stat-label">Queued</span></div>
        <div className="hr-stat"><XCircle size={16} style={{color:'var(--rose)'}}/> <span className="hr-stat-val">{failedCount}</span> <span className="hr-stat-label">Failed</span></div>
        <div className="hr-stat"><Eye size={16} style={{color:'var(--violet)'}}/> <span className="hr-stat-val">{sendLog.sent?.filter(s=>s.opened)?.length||0}</span> <span className="hr-stat-label">Opened</span></div>

        <div className="hr-controls">
          <button className="btn btn-ghost btn-sm" onClick={discoverEmails} disabled={discovering}
            title="Find HR emails from scraped job companies">
            <Sparkles size={13} className={discovering?'spin':''}/> {discovering ? 'Discovering…' : 'Discover from Jobs'}
          </button>
          <label className="dry-run-toggle">
            <input type="checkbox" checked={dryRun} onChange={e=>setDryRun(e.target.checked)} disabled={sending}/>
            <span>Dry Run</span>
          </label>
          <div style={{display:'flex',alignItems:'center',gap:6}}>
            <label style={{fontSize:'0.75rem',color:'var(--text-muted)'}}>Limit</label>
            <input className="input" type="number" value={limit} min={1} max={500}
              onChange={e=>setLimit(+e.target.value)} disabled={sending}
              style={{width:70,padding:'6px 10px'}}/>
          </div>
          <button className={`btn ${sending ? 'btn-rose' : dryRun ? 'btn-ghost' : 'btn-emerald'}`}
            onClick={runSend} disabled={emailList.length===0&&!sending}
            style={!dryRun && !sending ? {fontWeight:700} : {}}>
            {sending
              ? <><Square size={14}/> Stop</>
              : dryRun
              ? <><Eye size={14}/> Dry Run (preview)</>
              : <><Send size={14}/> 🚀 Send Emails</>}
          </button>
          <button className="btn btn-ghost btn-sm" onClick={loadEmails} disabled={loading} title="Refresh">
            <RefreshCw size={13} className={loading?'spin':''}/>
          </button>
        </div>
      </div>

      {/* ── Dry Run mode warning banner ──────────────────────────────────────── */}
      {dryRun && (
        <div className="notice" style={{background:'rgba(251,191,36,0.08)',border:'1px solid rgba(251,191,36,0.3)',color:'#fbbf24',gap:10}}>
          <span style={{fontSize:'1rem'}}>🔵</span>
          <span><strong>Dry Run mode ON</strong> — clicking "Dry Run" will only <em>preview</em> emails in the log, nothing will actually be sent.</span>
          <button className="btn" style={{marginLeft:'auto',background:'rgba(251,191,36,0.15)',border:'1px solid rgba(251,191,36,0.3)',color:'#fbbf24',padding:'5px 12px',borderRadius:6,fontSize:'0.8rem',cursor:'pointer'}}
            onClick={()=>setDryRun(false)}>
            ✉️ Switch to Live Send
          </button>
        </div>
      )}
      {!dryRun && (
        <div className="notice" style={{background:'rgba(16,185,129,0.07)',border:'1px solid rgba(16,185,129,0.25)',color:'var(--emerald)',gap:10}}>
          <span style={{fontSize:'1rem'}}>🟢</span>
          <span><strong>Live Send mode</strong> — clicking "Send Emails" will send real emails via Gmail. Already-sent addresses are automatically skipped.</span>
          <button className="btn" style={{marginLeft:'auto',background:'rgba(16,185,129,0.1)',border:'1px solid rgba(16,185,129,0.25)',color:'var(--emerald)',padding:'5px 12px',borderRadius:6,fontSize:'0.8rem',cursor:'pointer'}}
            onClick={()=>setDryRun(true)}>
            🔵 Switch to Dry Run
          </button>
        </div>
      )}

      {/* ── Discover result banner ───────────────────────────────────────────── */}
      {discoverResult && (
        <div className="notice info-notice" style={{justifyContent:'space-between'}}>
          <span>
            <Sparkles size={14}/>&nbsp;
            <strong>Discovered {discoverResult.discovered} emails</strong> from scraped companies
            &nbsp;·&nbsp; <strong>{discoverResult.added} new</strong> added to list
            &nbsp;·&nbsp; Total pool: <strong>{discoverResult.total}</strong>
          </span>
          <button className="btn btn-ghost btn-sm" onClick={()=>setDiscoverResult(null)}>✕</button>
        </div>
      )}

      {error && (
        <div className="notice error-notice">
          <AlertTriangle size={15}/> {error}
          <button className="btn btn-ghost btn-sm" style={{marginLeft:'auto'}} onClick={()=>setError(null)}>✕</button>
        </div>
      )}

      {/* ── Email Template Editor ────────────────────────────────────────────── */}
      <div className="card template-card">
        <button className="template-toggle" onClick={()=>setTplOpen(o=>!o)}>
          <div style={{display:'flex',alignItems:'center',gap:8}}>
            <FileText size={15} style={{color:'var(--violet)'}}/>
            <span style={{fontWeight:600,fontSize:'0.9rem'}}>Email Template</span>
            {templateSaved && <span className="badge badge-emerald">✓ Saved</span>}
          </div>
          <div style={{display:'flex',alignItems:'center',gap:8}}>
            <span style={{fontSize:'0.75rem',color:'var(--text-muted)'}}>Edit subject &amp; body before sending</span>
            {tplOpen ? <ChevronUp size={16}/> : <ChevronDown size={16}/>}
          </div>
        </button>

        {tplOpen && (
          <div className="template-body">
            <div className="field-group" style={{marginBottom:12}}>
              <label>Subject Line</label>
              <input className="input" value={subject} onChange={e=>setSubject(e.target.value)}
                placeholder="Email subject…" style={{fontSize:'0.85rem'}}/>
            </div>
            <div className="field-group" style={{marginBottom:16}}>
              <label>Email Body</label>
              <textarea className="input hr-textarea" rows={16} value={body}
                onChange={e=>setBody(e.target.value)}
                placeholder="Write your email body here…"
                style={{fontFamily:'inherit',fontSize:'0.84rem',lineHeight:1.7}}/>
            </div>
            <div style={{display:'flex',gap:10}}>
              <button className="btn btn-primary" onClick={saveTemplate}>
                <Save size={14}/> Save Template
              </button>
              <button className="btn btn-ghost" onClick={resetTemplate}>
                <RotateCcw size={14}/> Reset to Default
              </button>
              <span style={{fontSize:'0.75rem',color:'var(--text-muted)',alignSelf:'center',marginLeft:4}}>
                Saved template is used by <code style={{background:'rgba(255,255,255,0.06)',padding:'1px 5px',borderRadius:3}}>mail_sender.js</code> automatically
              </span>
            </div>
            {/* Preview */}
            <div className="tpl-preview">
              <div className="tpl-preview-label">Preview</div>
              <div className="tpl-preview-subject"><strong>Subject:</strong> {subject}</div>
              <pre className="tpl-preview-body">{body}</pre>
            </div>
          </div>
        )}
      </div>

      <div className="hr-layout">
        {/* ── Left: List + Add ──────────────────────────────────────────────── */}
        <div style={{display:'flex',flexDirection:'column',gap:14}}>

          {/* Add emails */}
          <div className="card hr-add-card">
            <div className="card-header" style={{marginBottom:12}}>
              <h3><Plus size={15}/> Add HR Emails</h3>
              <div style={{display:'flex',gap:8}}>
                <label className="btn btn-ghost btn-sm">
                  <Upload size={13}/> Import
                  <input type="file" accept=".txt,.json,.csv" style={{display:'none'}} onChange={handleImport}/>
                </label>
                <button className="btn btn-ghost btn-sm" onClick={exportEmails}><Download size={13}/> Export</button>
              </div>
            </div>
            <textarea className="input hr-textarea"
              placeholder={"Paste emails here — one per line, comma or semicolon separated:\nhr@company.com\ncareers@startup.io, jobs@tech.in"}
              value={addText} onChange={e=>setAddText(e.target.value)} rows={4}/>
            <button className="btn btn-primary" style={{marginTop:10,alignSelf:'flex-start'}}
              onClick={addEmails} disabled={!addText.trim()}>
              <Plus size={14}/> Add to List
            </button>
          </div>

          {/* Email list table */}
          <div className="card">
            <div className="card-header" style={{marginBottom:12}}>
              <h3>HR Contact List</h3>
              <div style={{display:'flex',gap:8,alignItems:'center'}}>
                <input className="input" style={{width:180,fontSize:'0.8rem'}}
                  placeholder="Search…" value={search} onChange={e=>setSearch(e.target.value)}/>
                <span className="badge badge-cyan">{filtered.length}</span>
              </div>
            </div>

            {loading ? (
              <div style={{color:'var(--text-muted)',textAlign:'center',padding:'24px 0',fontSize:'0.85rem'}}>Loading…</div>
            ) : filtered.length === 0 ? (
              <div className="notice info-notice">
                <Mail size={15}/> No emails yet — paste above, or click <strong style={{margin:'0 4px'}}>Discover from Jobs</strong> after running the pipeline.
              </div>
            ) : (
              <div className="scroll-x">
                <table className="hr-table">
                  <thead>
                    <tr><th>#</th><th>Email</th><th>Status</th><th>Sent At</th><th></th></tr>
                  </thead>
                  <tbody>
                    {filtered.map((e,i)=>(
                      <tr key={i} className={`hr-row ${e.status}`}>
                        <td className="mono text-muted">{e.sno}</td>
                        <td className="mono small">{e.email}</td>
                        <td>
                          <span className={`badge badge-${STATUS[e.status]?.color}`}>
                            {STATUS[e.status]?.icon} {STATUS[e.status]?.label}
                          </span>
                        </td>
                        <td className="mono small text-muted">
                          {e.sentAt ? new Date(e.sentAt).toLocaleString([],{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}) : '—'}
                        </td>
                        <td>
                          <button className="btn btn-ghost btn-sm" style={{color:'var(--rose)'}}
                            onClick={()=>removeEmail(e.email)}><Trash2 size={13}/></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* ── Right: Live log ────────────────────────────────────────────────── */}
        <div className="card hr-log-card">
          <div className="card-header" style={{marginBottom:12}}>
            <h3>Session Log</h3>
            <div style={{display:'flex',gap:8,alignItems:'center'}}>
              {sending && <span className="pulse-dot amber"/>}
              {liveLogs.length > 0 && (
                <button className="btn btn-ghost btn-sm" onClick={()=>setLiveLogs([])}>Clear</button>
              )}
            </div>
          </div>
          <div className="terminal" ref={logRef} style={{flex:1}}>
            {liveLogs.length === 0 && !sending && (
              <div style={{color:'var(--text-muted)',textAlign:'center',padding:'40px 0',lineHeight:2.4,fontSize:'0.8rem'}}>
                1. Edit your email template above ↑<br/>
                2. Click <span style={{color:'var(--emerald)'}}>Dry Run</span> to preview (safe)<br/>
                3. Uncheck Dry Run → <span style={{color:'var(--emerald)'}}>Send Emails</span> to go live<br/>
                <span style={{fontSize:'0.72rem',color:'var(--text-muted)'}}>
                  Already-sent emails are automatically skipped
                </span>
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
  );
}
