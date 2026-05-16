import { Bell, RefreshCw, Cpu, ChevronRight } from 'lucide-react';
import './Header.css';

export default function Header({ page, onRun, running }) {
  const pageNames = {
    dashboard: 'Dashboard',
    pipeline:  'AI Pipeline',
    jobs:      'Job Listings',
    outreach:  'Email Outreach',
    companies: 'Companies',
  };

  return (
    <header className="header">
      <div className="header-left">
        <div className="breadcrumb">
          <span className="bc-root">AgentHire</span>
          <ChevronRight size={14} className="bc-sep" />
          <span className="bc-current">{pageNames[page] || page}</span>
        </div>
        <div className="header-status">
          <span className="pulse-dot emerald" />
          <span className="status-label">Agent Ready</span>
        </div>
      </div>

      <div className="header-right">
        <div className="model-badge">
          <Cpu size={13} />
          <span>Agentic AI</span>
        </div>

        {(page === 'pipeline' || page === 'dashboard') && (
          <button
            className={`btn btn-primary btn-sm ${running ? 'running' : ''}`}
            onClick={onRun}
            disabled={running}
          >
            <RefreshCw size={14} className={running ? 'spin' : ''} />
            {running ? 'Running…' : 'Run Agent'}
          </button>
        )}

        <button className="icon-btn" title="Notifications">
          <Bell size={18} />
          <span className="notif-dot" />
        </button>

        <div className="avatar" title="Rajan Amrutiya">RA</div>
      </div>
    </header>
  );
}
