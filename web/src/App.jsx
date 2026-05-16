import { useState } from 'react';
import Sidebar   from './components/Sidebar';
import Header    from './components/Header';
import Dashboard  from './pages/Dashboard';
import Pipeline   from './pages/Pipeline';
import Jobs       from './pages/Jobs';
import Outreach   from './pages/Outreach';
import Companies  from './pages/Companies';
import HREmails   from './pages/HREmails';
import { useAgent } from './store/AgentStore';
import './App.css';

export default function App() {
  const [page, setPage] = useState('dashboard');
  const { running, startRun, config } = useAgent();

  const handleRun = () => {
    if (page !== 'pipeline') setPage('pipeline');
    startRun(config);
  };

  const pages = {
    dashboard: <Dashboard onNavigate={setPage} />,
    pipeline:  <Pipeline />,
    jobs:      <Jobs />,
    hremails:  <HREmails />,
    outreach:  <Outreach />,
    companies: <Companies />,
  };

  return (
    <div className="app-root">
      <Sidebar active={page} onChange={setPage} />
      <div className="app-content">
        <Header page={page} onRun={handleRun} running={running} />
        <main className="app-main">
          {pages[page] || pages.dashboard}
        </main>
      </div>
    </div>
  );
}
