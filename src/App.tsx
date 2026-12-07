import { useEffect, useRef, useState, FormEvent } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase, type Profile, type Chart } from './lib/supabase';
import landingHtml from './legacy/landing.html?raw';
import shellHtml from './legacy/shell.html?raw';
import { mountApp } from './legacy/app';
import { CITIES, OUTRA } from './legacy/data';

const Brand = () => (
  <div className="brand">
    <svg viewBox="0 0 40 40"><path d="M8 32A15 15 0 1 1 32 10" fill="none" stroke="url(#gg)" strokeWidth="2.2" /><circle cx="31" cy="10" r="2.6" fill="#e9b44c" /><path d="M20 9l2.2 8.8L31 20l-8.8 2.2L20 31l-2.2-8.8L9 20l8.8-2.2z" fill="#f6d27e" /><defs><linearGradient id="gg"><stop offset="0" stopColor="#7d6bff" /><stop offset="1" stopColor="#e9b44c" /></linearGradient></defs></svg>
    NODO NORTE
  </div>
);

const Loading = ({ msg }: { msg: string }) => (
  <div className="calc on"><div className="orb"><i /><i /><b /></div><h2 style={{ fontSize: 24 }}>{msg}</h2></div>
);

function Landing({ go }: { go: (v: 'signup' | 'login') => void }) {
  return <div onClick={e => { const t = (e.target as HTMLElement).closest('[data-go]') as HTMLElement | null; if (t) go(t.dataset.go === 'login' ? 'login' : 'signup'); }}
    dangerouslySetInnerHTML={{ __html: landingHtml }} />;
}

function Auth({ mode: m0, back }: { mode: 'signup' | 'login'; back: () => void }) {
  const [mode, setMode] = useState<'signup' | 'login' | 'reset'>(m0);
  const [nome, setNome] = useState(''), [email, setEmail] = useState(''), [senha, setSenha] = useState('');
  const [err, setErr] = useState(''), [ok, setOk] = useState(''), [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault(); setErr(''); setOk('');
    if (mode === 'signup' && nome.trim().length < 2) return setErr('Informe seu nome.');
    if (!/^\S+@\S+\.\S+$/.test(email)) return setErr('Informe um e-mail válido.');
    if (mode !== 'reset' && senha.length < 6) return setErr('A senha precisa ter pelo menos 6 caracteres.');
    setBusy(true);
    try {
      if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({ email, password: senha, options: { data: { nome: nome.trim() }, emailRedirectTo: location.origin } });
        if (error) throw error;
        if (!data.session) setOk('Conta criada! Enviamos um link de confirmação para o seu e-mail. Clique nele e depois entre aqui.');
      } else if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
        if (error) throw error;
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: location.origin });
        if (error) throw error;
        setOk('Se houver uma conta com esse e-mail, enviamos um link para criar uma nova senha.');
      }
    } catch (e: any) {
      const msg = String(e.message || e);
      setErr(/Invalid login/i.test(msg) ? 'E-mail ou senha incorretos.' : /already registered/i.test(msg) ? 'Este e-mail já tem conta. Entre com sua senha.' : /not confirmed/i.test(msg) ? 'Confirme seu e-mail pelo link que enviamos antes de entrar.' : msg);
    } finally { setBusy(false); }
  }
  return (
    <div className="auth"><form className="card authbox" onSubmit={submit} noValidate>
      <Brand />
      <h2 style={{ fontSize: 26 }}>{mode === 'signup' ? 'Crie sua conta' : mode === 'login' ? 'Entrar' : 'Recuperar senha'}</h2>
      {mode === 'signup' && <label>Seu nome<input value={nome} onChange={e => setNome(e.target.value)} autoComplete="name" /></label>}
      <label>E-mail<input type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" /></label>
      {mode !== 'reset' && <label>Senha<input type="password" value={senha} onChange={e => setSenha(e.target.value)} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} /></label>}
      <p className="err">{err}</p>
      {ok && <p className="note">{ok}</p>}
      <button className="btn" disabled={busy}>{busy ? 'Aguarde…' : mode === 'signup' ? 'Criar conta' : mode === 'login' ? 'Entrar' : 'Enviar link'}</button>
      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <button type="button" className="linkbtn" onClick={back}>← Início</button>
        {mode === 'login' && <button type="button" className="linkbtn" onClick={() => setMode('reset')}>Esqueci a senha</button>}
        <button type="button" className="linkbtn" onClick={() => { setMode(mode === 'signup' ? 'login' : 'signup'); setErr(''); setOk(''); }}>
          {mode === 'signup' ? 'Já tenho conta' : 'Criar conta'}</button>
      </div>
    </form></div>
  );
}

function NewPassword({ done }: { done: () => void }) {
  const [s, setS] = useState(''), [err, setErr] = useState('');
  return (
    <div className="auth"><form className="card authbox" onSubmit={async e => { e.preventDefault(); if (s.length < 6) return setErr('Mínimo de 6 caracteres.'); const { error } = await supabase.auth.updateUser({ password: s }); if (error) setErr(error.message); else done(); }}>
      <Brand /><h2 style={{ fontSize: 26 }}>Crie uma nova senha</h2>
      <label>Nova senha<input type="password" value={s} onChange={e => setS(e.target.value)} autoComplete="new-password" /></label>
      <p className="err">{err}</p><button className="btn">Salvar senha</button>
    </form></div>
  );
}

const TZS = [...new Set(CITIES.map((c: any) => c.tz))].sort() as string[];
function Onboarding({ profile, onDone }: { profile: Profile; onDone: (c: Chart) => void }) {
  const [dt, setDt] = useState(''), [hr, setHr] = useState(''), [ct, setCt] = useState('');
  const [lat, setLat] = useState(''), [lon, setLon] = useState(''), [tz, setTz] = useState('America/Sao_Paulo');
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault(); setErr('');
    if (!dt) return setErr('Informe a data de nascimento.');
    if (!hr) return setErr('Informe a hora de nascimento.');
    let c: any;
    if (ct === OUTRA) { const a = parseFloat(lat), b = parseFloat(lon); if (isNaN(a) || isNaN(b)) return setErr('Informe latitude e longitude.'); c = { n: 'Coordenadas', lat: a, lon: b, tz }; }
    else { const v = ct.toLowerCase().split(',')[0].trim(); c = CITIES.find((x: any) => `${x.n}, ${x.c}` === ct || x.n.toLowerCase() === v); if (!c) return setErr('Escolha a cidade na lista de sugestões.'); }
    setBusy(true);
    const [res] = await Promise.all([
      supabase.from('charts').insert({ nome: profile.nome || 'Meu mapa', relacao: 'eu', data_nasc: dt, hora_nasc: hr, cidade: c.n, lat: c.lat, lon: c.lon, tz: c.tz, principal: true }).select().single(),
      new Promise(r => setTimeout(r, 2000))]);
    if (res.error) { setBusy(false); return setErr(res.error.message); }
    onDone(res.data as Chart);
  }
  return (
    <div className="auth"><form className="card authbox" onSubmit={submit} noValidate>
      <Brand />
      {busy ? <Loading msg="Calculando seu céu…" /> : <>
        <div className="steps"><i className="on" /><i className="on" /><i /></div>
        <h2 style={{ fontSize: 26 }}>Olá, {profile.nome.split(' ')[0] || 'bem-vinda(o)'}! Agora, seu nascimento</h2>
        <p className="muted" style={{ margin: 0 }}>A hora exata faz diferença: um erro de 1 hora desloca suas linhas em cerca de 1.600 km. Confira na certidão de nascimento.</p>
        <div className="row2"><label>Data<input type="date" value={dt} onChange={e => setDt(e.target.value)} /></label><label>Hora<input type="time" value={hr} onChange={e => setHr(e.target.value)} /></label></div>
        <label>Cidade de nascimento<input list="ob-cities" value={ct} onChange={e => setCt(e.target.value)} placeholder="Digite e escolha na lista" /></label>
        <datalist id="ob-cities">{CITIES.map((c: any) => <option key={c.n + c.c} value={`${c.n}, ${c.c}`} />)}<option value={OUTRA} /></datalist>
        {ct === OUTRA && <div className="row2"><label>Latitude<input type="number" step="0.0001" value={lat} onChange={e => setLat(e.target.value)} /></label><label>Longitude<input type="number" step="0.0001" value={lon} onChange={e => setLon(e.target.value)} /></label>
          <label style={{ gridColumn: '1/-1' }}>Fuso horário<select value={tz} onChange={e => setTz(e.target.value)}>{TZS.map(z => <option key={z}>{z}</option>)}</select></label></div>}
        <p className="err">{err}</p>
        <button className="btn">Calcular meu mapa</button>
      </>}
    </form></div>
  );
}

function Shell({ profile, chart, onLogout }: { profile: Profile; chart: Chart; onLogout: () => void }) {
  const ref = useRef<HTMLDivElement>(null), api = useRef<any>(null);
  useEffect(() => {
    if (!ref.current || api.current) return;
    ref.current.innerHTML = shellHtml;
    api.current = mountApp({
      profile: { ...profile }, chart, onLogout,
      onPlan: () => api.current?.toast('O pagamento online entra na próxima etapa (Pix, cartão e assinatura).'),
      ai: async (body: any) => {
        const { data, error } = await supabase.functions.invoke('leitura', { body });
        if (error) { let m = 'Não foi possível gerar a leitura agora.'; try { m = (await (error as any).context.json()).erro || m; } catch { /* */ } throw new Error(m); }
        return data;
      },
    });
    const ch = supabase.channel('perfil').on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'profiles', filter: `id=eq.${profile.id}` },
      p => api.current?.setPlan((p.new as Profile).plano)).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, []);
  return <div ref={ref} />;
}

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [view, setView] = useState<'landing' | 'signup' | 'login' | 'newpass'>('landing');
  const [profile, setProfile] = useState<Profile | null>(null);
  const [chart, setChart] = useState<Chart | null | undefined>(undefined);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((ev, s) => { setSession(s); if (ev === 'PASSWORD_RECOVERY') setView('newpass'); });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) { setProfile(null); setChart(undefined); return; }
    (async () => {
      const uid = session.user.id;
      let p = (await supabase.from('profiles').select('*').eq('id', uid).maybeSingle()).data as Profile | null;
      if (!p) p = { id: uid, nome: session.user.user_metadata?.nome || '', email: session.user.email ?? null, plano: 'free', plano_ate: null };
      setProfile(p);
      const c = (await supabase.from('charts').select('*').eq('principal', true).maybeSingle()).data as Chart | null;
      setChart(c);
    })();
  }, [session?.user.id]);

  const logout = async () => { await supabase.auth.signOut(); setView('landing'); };

  if (session === undefined) return <div className="auth"><Loading msg="Carregando…" /></div>;
  if (view === 'newpass' && session) return <NewPassword done={() => setView('landing')} />;
  if (!session) return view === 'landing' ? <Landing go={setView} /> : <Auth key={view} mode={view === 'login' ? 'login' : 'signup'} back={() => setView('landing')} />;
  if (!profile || chart === undefined) return <div className="auth"><Loading msg="Abrindo seu céu…" /></div>;
  if (!chart) return <Onboarding profile={profile} onDone={setChart} />;
  return <Shell key={chart.id} profile={profile} chart={chart} onLogout={logout} />;
}
