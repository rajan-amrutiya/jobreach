import { createContext, useContext, useState, useCallback } from 'react';
import { safeJson } from '../lib/api';

const AgentContext = createContext(null);

const DEFAULT_CONFIG = {
  role: 'nodejs developer',
  location: 'ahmedabad',
  maxAge: 30,
  limit: 50,
  experienceYears: 3,
};

export function AgentProvider({ children }) {
  const [config,    setConfig]    = useState(DEFAULT_CONFIG);
  const [running,   setRunning]   = useState(false);
  const [jobs,      setJobs]      = useState([]);
  const [companies, setCompanies] = useState([]);
  const [lastLoc,   setLastLoc]   = useState('');

  const refreshJobs = useCallback(async () => {
    try { setJobs(await safeJson('/api/jobs')); }
    catch { /* backend not up yet — ignore */ }
  }, []);

  const refreshCompanies = useCallback(async () => {
    try { setCompanies(await safeJson('/api/companies')); }
    catch { /* backend not up yet — ignore */ }
  }, []);

  const startRun  = useCallback((cfg) => { setConfig(cfg); setRunning(true); }, []);
  const stopRun   = useCallback(() => setRunning(false), []);

  const completeRun = useCallback(async (loc) => {
    setLastLoc(loc);
    setRunning(false);
    await refreshJobs();
    await refreshCompanies();
  }, [refreshJobs, refreshCompanies]);

  return (
    <AgentContext.Provider value={{
      config, setConfig,
      running, setRunning,
      jobs, setJobs,
      companies, setCompanies,
      lastLoc,
      startRun, completeRun, stopRun,
      refreshJobs, refreshCompanies,
    }}>
      {children}
    </AgentContext.Provider>
  );
}

export function useAgent() {
  const ctx = useContext(AgentContext);
  if (!ctx) throw new Error('useAgent must be inside AgentProvider');
  return ctx;
}
