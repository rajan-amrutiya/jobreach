import { useState } from 'react';
import { Bot, Layers, Briefcase, Mail, BarChart2, ChevronLeft, ChevronRight, Zap, GitBranch, AtSign } from 'lucide-react';
import './Sidebar.css';

const NAV = [
  { id: 'dashboard',  label: 'Dashboard',      Icon: BarChart2  },
  { id: 'pipeline',   label: 'AI Pipeline',    Icon: Zap        },
  { id: 'jobs',       label: 'Job Listings',   Icon: Briefcase  },
  { id: 'hremails',   label: 'HR Emails',      Icon: AtSign     },
  { id: 'outreach',   label: 'Email Outreach', Icon: Mail       },
  { id: 'companies',  label: 'Companies',      Icon: Layers     },
];

export default function Sidebar({ active, onChange }) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <aside className={`sidebar ${collapsed ? 'collapsed' : ''}`}>
      {/* Logo */}
      <div className="sidebar-logo">
        <div className="logo-icon"><Bot size={22} /></div>
        {!collapsed && (
          <div className="logo-text">
            <span className="gradient-text">AgentHire</span>
            <span className="logo-sub">AI · Powered</span>
          </div>
        )}
      </div>

      <div className="sidebar-divider" />

      {/* Nav */}
      <nav className="sidebar-nav">
        {NAV.map(({ id, label, Icon }) => (
          <button
            key={id}
            className={`nav-item ${active === id ? 'active' : ''}`}
            onClick={() => onChange(id)}
            title={collapsed ? label : undefined}
          >
            <Icon size={18} />
            {!collapsed && <span>{label}</span>}
            {active === id && <span className="nav-indicator" />}
          </button>
        ))}
      </nav>

      <div className="sidebar-bottom">
        <div className="sidebar-divider" />
        <a
          href="https://github.com"
          target="_blank"
          rel="noreferrer"
          className={`nav-item ${collapsed ? 'centered' : ''}`}
          title="GitHub"
        >
          <GitBranch size={18} />
          {!collapsed && <span>Source Code</span>}
        </a>
        <button
          className="collapse-btn"
          onClick={() => setCollapsed(c => !c)}
          title={collapsed ? 'Expand' : 'Collapse'}
        >
          {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          {!collapsed && <span>Collapse</span>}
        </button>
      </div>
    </aside>
  );
}
