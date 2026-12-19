import React, { useState } from 'react';
import { ShieldCheck, Leaf } from 'lucide-react';
import { supabase } from './supabase';
export default function Login({ configurationMissing = false, passwordSetup = false, onPasswordSaved }) {
  const [mode, setMode] = useState(passwordSetup ? 'reset' : 'signin'), [email, setEmail] = useState(''), [password, setPassword] = useState(''), [message, setMessage] = useState(''), [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState('');
  async function submit(e) {
    e.preventDefault(); setMessage(''); setBusy(true);
    try {
      if (mode === 'forgot') {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: 'https://ryantrace.vercel.app' });
        if (error) throw error;
        setMessage('If an account exists, a password reset email will arrive shortly. Check spam too.');
      } else if (mode === 'reset') {
        if (password !== confirm) throw new Error('Passwords do not match.');
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
        onPasswordSaved?.();
      } else if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: 'https://ryantrace.vercel.app' } });
        if (error) throw error;
        setMessage(data.session ? 'Account created. You can continue.' : 'Check your email to confirm your account, then sign in.');
      } else { const { error } = await supabase.auth.signInWithPassword({ email, password }); if (error) throw error; }
    } catch (err) { setMessage(err.message || 'Unable to complete sign-in.'); }
    finally { setBusy(false); }
  }
  return <main className="auth-page">
    <section className="auth-brand"><div className="brand-mark"><Leaf size={26}/></div><div className="eyebrow">FOOD SAFETY · TRACEABILITY · CONTROL</div><h1>Know every lot.<br/><em>Trust every step.</em></h1><p>One connected workspace for receiving, production, inventory, shipping, and traceability records.</p><div className="trust"><ShieldCheck size={17}/> Built with tenant-scoped access and Supabase authentication</div></section>
    <section className="auth-panel"><div className="auth-card"><div className="mobile-brand"><Leaf/> RyanTrace</div><div className="eyebrow dark">SECURE WORKSPACE</div>
      <h2>{configurationMissing ? 'Connect your database' : mode === 'reset' ? 'Set your password' : mode === 'forgot' ? 'Reset your password' : mode === 'signin' ? 'Welcome to RyanTrace' : 'Create your account'}</h2>
      <p>Food Traceability &amp; Compliance Management</p><p>Secure. Traceable. Connected.</p>
      {configurationMissing ? <p className="notice">The application is ready, but its Supabase environment settings are missing. Configure the Vercel Supabase environment settings.</p> :
      <form key={mode} onSubmit={submit}>{mode !== 'reset' && <label>Email address<input type="email" required autoComplete={mode==='signin'?'section-signin email':'section-signup email'} value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@company.com"/></label>}{mode !== 'forgot' && <label>Password<input type="password" required minLength={mode === 'signin' ? undefined : 8} autoComplete={mode==='signin'?'section-signin current-password':'section-signup new-password'} value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters"/></label>}{mode === 'reset' && <label>Confirm password<input type="password" required minLength={8} autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)}/></label>}<button className="primary full" disabled={busy}>{busy ? 'Please wait…' : mode === 'reset' ? 'Save password' : mode === 'forgot' ? 'Send reset email' : mode === 'signin' ? 'Sign in securely' : 'Create account'}</button>{message && <div className="notice" role="status">{message}</div>}</form>}
      {!configurationMissing && mode === 'signin' && <button className="text-button" onClick={()=>{setMode('forgot');setMessage('');setPassword('')}}>Forgot password?</button>}
      {!configurationMissing && mode !== 'reset' && <button className="text-button" disabled={busy} onClick={()=>{setEmail('');setPassword('');setMessage('');setMode(mode==='signin'?'signup':'signin')}}>{mode==='signin' ? 'New to RyanTrace? Create an account' : 'Already registered? Sign in'}</button>}
      <div className="fineprint">Access is controlled by your organization’s account and database permissions.</div><div className="fineprint">© {new Date().getFullYear()} RyanTrace. All rights reserved.</div>
    </div></section></main>;
}