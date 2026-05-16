import { useState, useEffect, useRef } from 'react';
import { Play, Square, CheckCircle2, Loader2, Settings2, Wifi, WifiOff } from 'lucide-react';
import { PIPELINE_STEPS } from '../data/mockData';
import { useAgent } from '../store/AgentStore';
import './Pipeline.css';

export default function Pipeline() {
  const { running, setRunning, completeRun, stopRun, config, setConfig } = useAgent();

  const [localConfig, setLocalConfig] = useState(config);
  const [activeStep,  setActiveStep]  = useState(null);
  const [doneSteps,   setDoneSteps]   = useState([]);
  const [logs,        setLogs]        = useState([]);
  const [progress,    setProgress]    = useState(0);
  const [apiOnline,   setApiOnline]   = useState(null);   // null=checking, true, false
  const logRef   = useRef(null);
  const esRef    = useRef(null);   // EventSource ref
  const stepSimRef = useRef(null); // step animation interval

  /* ── Check API health on mount ─────────────────────────────────────────── */
  useEffect(() => {
    fetch('/api/status', { signal: AbortSignal.timeout(3000) })
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        setApiOnline(true);
        if (data?.running) {
          setRunning(true);
          addLog({ type: 'info', msg: '🔄 Reconnecting to running scraper…' });
          connectSSE(data.location || localConfig.location);
        }
      })
      .catch(() => setApiOnline(false));
  }, []);

  /* ── Scroll log ──────────────────────────────────────────────────────────── */
  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [logs]);

  /* ── Sync localConfig from store ─────────────────────────────────────────── */
  useEffect(() => { setLocalConfig(config); }, [config]);

  const addLog = (log) =>
    setLogs(prev => [...prev, {
      ...log,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    }]);

  /* ── Connect SSE stream from backend ─────────────────────────────────────── */
  function connectSSE(location) {
    if (esRef.current) esRef.current.close();

    const es = new EventSource('/api/scrape/stream');
    esRef.current = es;

    es.onmessage = (e) => {
      try {
        const { type, msg } = JSON.parse(e.data);
        addLog({ type, msg });
        advanceStepFromLog(msg);
      } catch { /* ignore */ }
    };

    es.addEventListener('status', (e) => {
      const { running: r } = JSON.parse(e.data);
      if (!r) setRunning(false);
    });

    es.addEventListener('done', (e) => {
      const { code, stopped } = JSON.parse(e.data);
      es.close();
      esRef.current = null;
      clearInterval(stepSimRef.current);
      setActiveStep(null);
      setProgress(100);
      setRunning(false);
      if (!stopped) completeRun(location);
      addLog({
        type: code === 0 ? 'success' : stopped ? 'warn' : 'error',
        msg: code === 0
          ? `✅ Scrape complete for "${location}" — Jobs & Companies updated!`
          : stopped ? '⏹ Stopped by user.' : `❌ Scraper exited with code ${code}`,
      });
    });

    es.onerror = () => {
      // SSE reconnects automatically; ignore transient errors
    };
  }

  /* ── Map log keywords → pipeline step progress ───────────────────────────── */
  const stepKeywords = [
    ['Searching:', 'Found:', 'Discovered'],                       // step 1
    ['Trying direct', 'Career page', 'career link', 'subdomain'], // step 2
    ['Scraping jobs', 'relevant job', 'listings extracted'],      // step 3
    ['keyword filter', 'date filter', 'Saved to'],                // step 4
    ['Loading hremailOutreach', 'Sent →', 'email', 'Session'],   // step 5
  ];

  const completedRef = useRef([]);

  function advanceStepFromLog(msg) {
    for (let i = 0; i < stepKeywords.length; i++) {
      const stepId = i + 1;
      if (stepKeywords[i].some(kw => msg.includes(kw))) {
        setActiveStep(stepId);
        setProgress(Math.round((i / stepKeywords.length) * 100));
        if (!completedRef.current.includes(stepId - 1) && stepId > 1) {
          completedRef.current = [...completedRef.current, stepId - 1];
          setDoneSteps([...completedRef.current]);
        }
        break;
      }
    }
    // Mark complete when "Scraping Complete!" log arrives
    if (msg.includes('Scraping Complete') || msg.includes('Pipeline complete')) {
      completedRef.current = [1, 2, 3, 4];
      setDoneSteps([1, 2, 3, 4]);
      setActiveStep(5);
      setProgress(90);
    }
  }

  /* ── Start / Stop handler ────────────────────────────────────────────────── */
  const handleToggle = async () => {
    if (running) {
      // Stop
      esRef.current?.close();
      clearInterval(stepSimRef.current);
      setRunning(false);
      setActiveStep(null);
      setProgress(0);
      try { await fetch('/api/scrape/stop', { method: 'POST' }); } catch { /* ignore */ }
      addLog({ type: 'warn', msg: '⏹ Agent stopped.' });
      return;
    }

    const loc = localConfig.location.trim() || 'ahmedabad';
    setConfig({ ...localConfig, location: loc });

    setLogs([]);
    setDoneSteps([]);
    completedRef.current = [];
    setActiveStep(null);
    setProgress(0);

    addLog({ type: 'info', msg: `🚀 Starting real scraper for "${loc}"…` });

    try {
      const res = await fetch('/api/scrape', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role:            localConfig.role,
          location:        loc,
          maxAge:          localConfig.maxAge,
          limit:           localConfig.limit,
          experienceYears: localConfig.experienceYears,
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: res.statusText }));
        addLog({ type: 'error', msg: `❌ ${err.error || 'Failed to start scraper'}` });
        return;
      }

      setRunning(true);
      addLog({ type: 'success', msg: `✅ Scraper spawned. Connecting to live log stream…` });
      connectSSE(loc);

    } catch (err) {
      addLog({ type: 'error', msg: `❌ Cannot reach backend: ${err.message}` });
      addLog({ type: 'warn',  msg: `⚠️  Make sure backend is running: cd /path/to/job-scrapper && node server.js` });
    }
  };

  const logClass = (t) => ({ success: 'log-success', error: 'log-error', warn: 'log-warn', info: 'log-info' }[t] || 'log-default');

  return (
    <div className="page-enter pipeline-page">

      {/* API Status Banner */}
      {apiOnline === false && (
        <div className="api-offline-banner">
          <WifiOff size={15} />
          <span>Backend server offline — run <code>node server.js</code> in the project root first</span>
        </div>
      )}
      {apiOnline === true && !running && logs.length === 0 && (
        <div className="api-online-banner">
          <Wifi size={15} />
          <span>Backend connected · Real scraper ready</span>
        </div>
      )}

      {/* Config Card */}
      <div className="card config-card">
        <div className="config-header">
          <Settings2 size={16} style={{ color: 'var(--violet)' }} />
          <h3>Agent Configuration</h3>
          {!running && (
            <span style={{ marginLeft: 'auto', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              Real scraper · results update Jobs & Companies pages
            </span>
          )}
        </div>
        <div className="config-fields">
          <div className="field-group">
            <label>Target Role</label>
            <input className="input" value={localConfig.role}
              onChange={e => setLocalConfig(c => ({ ...c, role: e.target.value }))}
              placeholder="nodejs developer" disabled={running} />
          </div>
          <div className="field-group">
            <label>Location</label>
            <input className="input" value={localConfig.location}
              onChange={e => setLocalConfig(c => ({ ...c, location: e.target.value }))}
              placeholder="pune, bangalore, mumbai…" disabled={running} />
          </div>
          <div className="field-group">
            <label>Max Age (days)</label>
            <input className="input" type="number" value={localConfig.maxAge}
              onChange={e => setLocalConfig(c => ({ ...c, maxAge: +e.target.value }))}
              min={1} max={90} disabled={running} />
          </div>
          <div className="field-group">
            <label>My Experience (yrs)</label>
            <input className="input" type="number" value={localConfig.experienceYears}
              onChange={e => setLocalConfig(c => ({ ...c, experienceYears: +e.target.value }))}
              min={0} max={30} disabled={running} />
          </div>
          <div className="field-group">
            <label>Company Limit</label>
            <input className="input" type="number" value={localConfig.limit}
              onChange={e => setLocalConfig(c => ({ ...c, limit: +e.target.value }))}
              min={1} max={150} disabled={running} />
          </div>
          <button className={`btn ${running ? 'btn-rose' : 'btn-primary'}`} onClick={handleToggle}
            disabled={apiOnline === false}>
            {running ? <><Square size={15} /> Stop Agent</> : <><Play size={15} /> Run Agent</>}
          </button>
        </div>
        {running && (
          <div style={{ marginTop: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: 6 }}>
              <span>Scraping <strong style={{ color: 'var(--cyan)' }}>{localConfig.location}</strong> in real-time</span>
              <span>{progress}%</span>
            </div>
            <div className="progress-bar"><div className="progress-fill" style={{ width: `${progress}%` }} /></div>
          </div>
        )}
      </div>

      <div className="pipeline-main">
        {/* Steps */}
        <div className="steps-column">
          <h3 style={{ marginBottom: 20, fontSize: '0.95rem' }}>Pipeline Steps</h3>
          {PIPELINE_STEPS.map((step, idx) => {
            const isDone   = doneSteps.includes(step.id);
            const isActive = activeStep === step.id;
            return (
              <div key={step.id} className={`pipeline-step ${isDone ? 'done' : ''} ${isActive ? 'active' : ''}`}>
                <div className="step-connector">
                  <div className={`step-circle color-${step.color}`}>
                    {isDone   && <CheckCircle2 size={16} />}
                    {isActive && <Loader2 size={16} className="spin" />}
                    {!isDone && !isActive && <span style={{ fontSize: '1.1rem' }}>{step.icon}</span>}
                  </div>
                  {idx < PIPELINE_STEPS.length - 1 && (
                    <div className={`step-line ${isDone ? 'line-done' : ''}`} />
                  )}
                </div>
                <div className="step-content">
                  <div className="step-number">Step {step.id}</div>
                  <div className="step-label">{step.label}</div>
                  <div className="step-desc">{step.desc}</div>
                  {isActive && <div className="step-active-badge"><Loader2 size={11} className="spin" /> Running…</div>}
                  {isDone   && <div className="step-done-badge"><CheckCircle2 size={11} /> Complete</div>}
                </div>
              </div>
            );
          })}
        </div>

        {/* Live Log */}
        <div className="log-column">
          <div className="card" style={{ height: '100%' }}>
            <div className="card-header" style={{ marginBottom: 12 }}>
              <h3>Live Agent Log</h3>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {running && <span className="pulse-dot cyan" />}
                <span className="badge badge-cyan mono">{logs.length} lines</span>
              </div>
            </div>
            <div className="terminal" ref={logRef}>
              {logs.map((l, i) => (
                <div key={i} className="log-line">
                  <span className="log-time">{l.time}</span>
                  <span className={logClass(l.type)}>{l.msg}</span>
                </div>
              ))}
              {running && <div className="log-line"><span className="log-time">…</span><span className="log-info">▌</span></div>}
              {logs.length === 0 && !running && (
                <div style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '40px 0', lineHeight: 2.2 }}>
                  Configure location above and press <span style={{ color: 'var(--cyan)' }}>Run Agent</span><br />
                  <span style={{ fontSize: '0.75rem' }}>The real <code>jobApplier.js</code> will run and stream logs here live</span><br />
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Jobs &amp; Companies pages update automatically when complete</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
