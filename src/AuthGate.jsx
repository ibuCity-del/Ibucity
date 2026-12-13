import { useEffect, useState } from 'react';
import { supabase, isSupabaseConfigured } from './lib/supabase';
import { LockKeyhole, Mail, UserRound, ArrowRight } from 'lucide-react';

export default function AuthGate({ children }) {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!supabase) { setLoading(false); return; }
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => setSession(nextSession));
    return () => listener.subscription.unsubscribe();
  }, []);

  async function submit(event) {
    event.preventDefault();
    setBusy(true); setMessage('');
    try {
      if (mode === 'signup') {
        const { error } = await supabase.auth.signUp({
          email, password,
          options: { data: { full_name: fullName.trim() } }
        });
        if (error) throw error;
        setMessage('Account created. Check your email if confirmation is enabled, then sign in.');
        setMode('login');
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
    } catch (error) {
      setMessage(error.message || 'Something went wrong. Please try again.');
    } finally { setBusy(false); }
  }

  if (!isSupabaseConfigured) return <main className="setup-screen">
    <div className="auth-brand"><span className="brand-mark">c</span>connectly</div>
    <section className="setup-card">
      <div className="auth-symbol"><LockKeyhole size={25}/></div>
      <p className="eyebrow">ONE MORE SETUP STEP</p>
      <h1>Connect your database</h1>
      <p>Connectly's sign-in is ready, but it needs your Supabase project URL and publishable key to activate accounts.</p>
      <ol>
        <li>Create a project at <a href="https://supabase.com/dashboard" target="_blank" rel="noreferrer">Supabase</a>.</li>
        <li>Open Project Settings → API and copy the Project URL and publishable/anon key.</li>
        <li>In your deployment settings, add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code>.</li>
        <li>For local development, copy <code>.env.example</code> to <code>.env</code> and fill in those values.</li>
      </ol>
      <p className="security-note">Never put a Supabase service-role key in frontend code or commit real credentials to GitHub.</p>
    </section>
  </main>;

  if (loading) return <div className="auth-loading">Loading Connectly…</div>;
  if (session) return <>{children}<button className="signout-fab" onClick={() => supabase.auth.signOut()}>Sign out</button></>;

  return <main className="auth-screen">
    <div className="auth-brand"><span className="brand-mark">c</span>connectly</div>
    <section className="auth-card">
      <div className="auth-symbol"><UserRound size={25}/></div>
      <p className="eyebrow">YOUR COMMUNITY, YOUR SPACE</p>
      <h1>{mode === 'login' ? 'Welcome back' : 'Create your account'}</h1>
      <p className="auth-subtitle">{mode === 'login' ? 'Sign in to catch up with your people.' : 'Join Connectly and start sharing.'}</p>
      <form onSubmit={submit}>
        {mode === 'signup' && <label>Full name<div className="auth-input"><UserRound size={17}/><input required value={fullName} onChange={e=>setFullName(e.target.value)} placeholder="Your name" maxLength={60}/></div></label>}
        <label>Email address<div className="auth-input"><Mail size={17}/><input required type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email"/></div></label>
        <label>Password<div className="auth-input"><LockKeyhole size={17}/><input required type="password" minLength={8} value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters" autoComplete={mode==='login'?'current-password':'new-password'}/></div></label>
        {message && <p className="auth-message" role="status">{message}</p>}
        <button className="primary-button auth-submit" disabled={busy}>{busy?'Please wait…':mode==='login'?'Sign in':'Create account'} <ArrowRight size={17}/></button>
      </form>
      <p className="auth-switch">{mode==='login'?"New to Connectly?":"Already have an account?"} <button onClick={()=>{setMode(mode==='login'?'signup':'login');setMessage('')}}>{mode==='login'?'Create an account':'Sign in'}</button></p>
    </section>
    <p className="auth-legal">By continuing, you agree to follow Connectly's community guidelines.</p>
  </main>;
}
