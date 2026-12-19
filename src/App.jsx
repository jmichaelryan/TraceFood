import { useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { supabase, supabaseConfigured } from './supabase';
import Login from './Login.jsx';
import Dashboard from './Dashboard.jsx';

function Loading() {
  return <div className="loading"><div className="spinner"/><span>Loading RyanTrace…</span></div>;
}

export default function App() {
  const [session, setSession] = useState(undefined);
  const [passwordSetup, setPasswordSetup] = useState(() => ['invite','recovery'].includes(new URLSearchParams(window.location.hash.slice(1)).get('type')));
  useEffect(() => {
    if (!supabaseConfigured) { setSession(null); return; }
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => { if (event === 'PASSWORD_RECOVERY') setPasswordSetup(true); setSession(nextSession); });
    return () => listener.subscription.unsubscribe();
  }, []);
  if (session === undefined) return <Loading />;
  if (!supabaseConfigured) return <Login configurationMissing />;
  if (passwordSetup && session) return <Login passwordSetup onPasswordSaved={() => { setPasswordSetup(false); window.history.replaceState(null, '', '/'); }} />;
  return <Routes>
    <Route path="/login" element={session ? <Navigate to="/" replace /> : <Login />} />
    <Route path="/*" element={session ? <Dashboard session={session}/> : <Navigate to="/login" replace />} />
  </Routes>;
}