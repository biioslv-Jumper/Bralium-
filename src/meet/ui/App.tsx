// Rafa Meet — tela inicial, conta e criação de sala. A chamada fica em Call.tsx.
import React, { useEffect, useMemo, useState } from 'react';
import { hasAndroidScreen } from '../androidScreen';
import { Cloud, Session } from '../../cloud/cloud';
import { createRoom, DEFAULT_SETTINGS, makeCloud, parseRoom, remember, RoomSettings, save, stored } from '../api';
import { Call } from './Call';
import { I } from './icons';
import { Prejoin, JoinChoice } from './Prejoin';
import { applyTheme, hue, initials, toast, useToasts } from './store';

export interface Me { id: string; email: string; name: string; avatar: string | null }

function roomFromUrl(): string | null {
  const m = location.pathname.match(/\/room\/([A-Za-z0-9-]+)/) || location.search.match(/[?&]room=([A-Za-z0-9-]+)/);
  return m ? parseRoom(m[1]) : null;
}
export function roomLink(id: string) {
  const s = stored();
  const local = !/supabase\.co/.test(s.url) && location.port; // servidor local: link mantém a mesma origem
  return local ? `${location.origin}/room/${id}` : `${location.origin}/room/${id}`;
}
export function go(path: string) { history.pushState(null, '', path); dispatchEvent(new PopStateEvent('popstate')); }

export function MeetApp() {
  const [session, setSession] = useState<Session | null>(stored().session);
  const cloud = useMemo(() => makeCloud(setSession), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [me, setMe] = useState<Me | null>(null);
  const [room, setRoom] = useState<string | null>(roomFromUrl());
  const [joined, setJoined] = useState<JoinChoice | null>(null);
  const [modal, setModal] = useState<null | 'auth' | 'create' | 'profile' | 'newpass'>(null);
  const [theme, setTheme] = useState<'auto' | 'dark' | 'light'>(() => { try { return (localStorage.getItem('rafa-meet-theme') as 'auto') || 'auto'; } catch { return 'auto'; } });

  useEffect(() => {
    const on = () => { setRoom(roomFromUrl()); setJoined(null); };
    addEventListener('popstate', on);
    // volta de links do e-mail (confirmação / nova senha)
    if (location.hash.includes('access_token')) {
      const recovery = location.hash.includes('type=recovery');
      cloud.takeSessionFromHash(location.hash);
      history.replaceState(null, '', location.pathname + location.search);
      if (recovery) setModal('newpass');
    }
    return () => removeEventListener('popstate', on);
  }, [cloud]);
  useEffect(() => {
    if (!session) { setMe(null); return; }
    cloud.getUser().then((u) => setMe({ id: u.id, email: u.email, name: String(u.user_metadata?.name || u.email.split('@')[0]), avatar: (u.user_metadata?.avatar as string) || null }))
      .catch(() => setMe(null));
  }, [session, cloud]);

  if (room && joined) return <Call cloud={cloud} roomId={room} me={me} choice={joined} onLeave={() => { setJoined(null); go('/meet'); }} />;
  return (
    <div className="home">
      <header className="hbar">
        <div className="brand"><span className="logo" aria-hidden="true"><I n="cam" s={18} /></span>Rafa Meet</div>
        <button className="ib" aria-label="Alternar tema" onClick={() => { const n = theme === 'dark' ? 'light' : theme === 'light' ? 'auto' : 'dark'; setTheme(n); applyTheme(n); }} title={`Tema: ${theme === 'auto' ? 'automático' : theme === 'dark' ? 'escuro' : 'claro'}`}><I n={theme === 'light' ? 'sun' : 'moon'} /></button>
        {me ? <button className="me" onClick={() => setModal('profile')} data-testid="profile-btn"><Avatar name={me.name} src={me.avatar} size={32} /><span className="hide-sm">{me.name}</span></button>
          : <button className="btn ghost" onClick={() => setModal('auth')} data-testid="login-btn">Entrar</button>}
      </header>
      {room ? <Prejoin cloud={cloud} roomId={room} me={me} onJoin={setJoined} onBack={() => go('/meet')} onLogin={() => setModal('auth')} />
        : <Home me={me} onCreate={() => (me ? setModal('create') : (toast('Entre na sua conta para criar reuniões.'), setModal('auth')))} />}
      {modal === 'auth' && <AuthModal cloud={cloud} onClose={() => setModal(null)} />}
      {modal === 'profile' && me && <Profile cloud={cloud} me={me} onClose={() => setModal(null)} onSaved={(m) => setMe(m)} />}
      {modal === 'newpass' && <NewPassword cloud={cloud} onClose={() => setModal(null)} />}
      {modal === 'create' && <CreateRoom cloud={cloud} onClose={() => setModal(null)} />}
      <Toasts />
    </div>
  );
}

const ANDROID_APK = 'https://github.com/biioslv-Jumper/Bralium-/releases/download/android-latest/rafa-meet.apk';

function Home({ me, onCreate }: { me: Me | null; onCreate: () => void }) {
  const [code, setCode] = useState('');
  const recent = stored().recent;
  const join = () => { const id = parseRoom(code); if (!id) { toast('Código inválido. Ele tem o formato ABCD-1234-EFGH.', 'erro'); return; } go(`/room/${id}`); };
  return (
    <main className="hero">
      <section className="heroL">
        <h1>Reuniões de vídeo simples, rápidas e suas.</h1>
        <p className="lead">Vídeo, áudio, tela e chat direto no navegador — no computador ou no celular, sem instalar nada.</p>
        <div className="heroActions">
          <button className="btn primary big" onClick={onCreate} data-testid="create-btn"><I n="plus" /> Criar reunião</button>
          <form className="joinf" onSubmit={(e) => { e.preventDefault(); join(); }}>
            <input className="in" placeholder="Código ou link da reunião" value={code} onChange={(e) => setCode(e.target.value)} aria-label="Código ou link da reunião" data-testid="join-code" />
            <button className="btn" disabled={!code.trim()} data-testid="join-btn"><I n="enter" s={18} /> Entrar</button>
          </form>
        </div>
        {!me && <p className="muted small">Para entrar numa reunião não precisa de conta. Para criar, sim.</p>}
        {/Android/i.test(navigator.userAgent) && !hasAndroidScreen() && (
          <a className="btn" href={ANDROID_APK} data-testid="android-app"><I n="screen" s={18} /> Baixar o app Android (para compartilhar a tela)</a>
        )}
      </section>
      <section className="heroR">
        <div className="mock" aria-hidden="true">{[0, 1, 2, 3].map((i) => <div key={i} className={'mt ' + (i === 1 ? 'talk' : '')}><span style={{ background: `hsl(${i * 80 + 250} 60% 55%)` }} /></div>)}</div>
        {recent.length > 0 && (
          <div className="recent">
            <h3>Recentes</h3>
            {recent.slice(0, 5).map((r) => <button key={r.id} className="ritem" onClick={() => go(`/room/${r.id}`)}><b>{r.name}</b><span className="muted small">{r.id} · {new Date(r.at).toLocaleDateString('pt-BR')}</span></button>)}
          </div>
        )}
      </section>
    </main>
  );
}

export function Avatar({ name, src, size = 40 }: { name: string; src?: string | null; size?: number }) {
  return src ? <img className="av" src={src} alt="" width={size} height={size} style={{ width: size, height: size }} />
    : <span className="av" style={{ width: size, height: size, fontSize: size * 0.4, background: `hsl(${hue(name)} 55% 45%)` }} aria-hidden="true">{initials(name)}</span>;
}

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [onClose]);
  return (
    <div className="mback" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={'modal ' + (wide ? 'wide' : '')} role="dialog" aria-modal="true" aria-label={title}>
        <div className="mhead"><h2>{title}</h2><button className="ib" onClick={onClose} aria-label="Fechar"><I n="close" /></button></div>
        {children}
      </div>
    </div>
  );
}

function AuthModal({ cloud, onClose }: { cloud: Cloud; onClose: () => void }) {
  const [tab, setTab] = useState<'login' | 'signup' | 'forgot'>('login');
  const [email, setEmail] = useState(''); const [pass, setPass] = useState(''); const [name, setName] = useState('');
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState('');
  const run = async (fn: () => Promise<void>) => { setBusy(true); setMsg(''); try { await fn(); } catch (e) { setMsg(humanAuth((e as Error).message)); } finally { setBusy(false); } };
  return (
    <Modal title={tab === 'login' ? 'Entrar' : tab === 'signup' ? 'Criar conta' : 'Recuperar senha'} onClose={onClose}>
      <div className="seg">{(['login', 'signup'] as const).map((t) => <button key={t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{t === 'login' ? 'Entrar' : 'Criar conta'}</button>)}</div>
      <form className="form" onSubmit={(e) => {
        e.preventDefault();
        if (tab === 'login') run(async () => { await cloud.signInPassword(email.trim(), pass); toast('Bem-vindo de volta!', 'ok'); onClose(); });
        else if (tab === 'signup') run(async () => {
          if (pass.length < 8) throw new Error('A senha precisa de pelo menos 8 caracteres.');
          const r = await cloud.signUp(email.trim(), pass, { name: name.trim() || email.split('@')[0] }, location.origin + '/meet');
          if (r === 'ok') { toast('Conta criada!', 'ok'); onClose(); } else setMsg('Enviamos um e-mail de confirmação. Abra o link e depois entre aqui.');
        });
        else run(async () => { await cloud.recover(email.trim(), location.origin + '/meet'); setMsg('Se o e-mail estiver cadastrado, você vai receber um link para criar uma nova senha.'); });
      }}>
        {tab === 'signup' && <label>Nome<input className="in" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" data-testid="auth-name" /></label>}
        <label>E-mail<input className="in" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" data-testid="auth-email" /></label>
        {tab !== 'forgot' && <label>Senha<input className="in" type="password" required minLength={tab === 'signup' ? 8 : 1} value={pass} onChange={(e) => setPass(e.target.value)} autoComplete={tab === 'signup' ? 'new-password' : 'current-password'} data-testid="auth-pass" /></label>}
        {msg && <p className="note" role="status">{msg}</p>}
        <button className="btn primary" disabled={busy} data-testid="auth-submit">{busy ? 'Aguarde…' : tab === 'login' ? 'Entrar' : tab === 'signup' ? 'Criar conta' : 'Enviar link'}</button>
        {tab === 'login' && <button type="button" className="link" onClick={() => setTab('forgot')}>Esqueci minha senha</button>}
      </form>
    </Modal>
  );
}
function humanAuth(m: string) {
  if (/Invalid login|invalid_grant|credentials/i.test(m)) return 'E-mail ou senha incorretos.';
  if (/already registered|already exists/i.test(m)) return 'Este e-mail já tem conta. Use "Entrar".';
  if (/Email not confirmed/i.test(m)) return 'Confirme o seu e-mail (veja a caixa de entrada) antes de entrar.';
  if (/rate limit|429/i.test(m)) return 'Muitas tentativas. Espere um pouco e tente de novo.';
  if (/Failed to fetch|NetworkError/i.test(m)) return 'Sem conexão com o servidor.';
  return m.replace(/^Supabase \d+: /, '');
}

function Profile({ cloud, me, onClose, onSaved }: { cloud: Cloud; me: Me; onClose: () => void; onSaved: (m: Me) => void }) {
  const [name, setName] = useState(me.name); const [avatar, setAvatar] = useState(me.avatar); const [busy, setBusy] = useState(false);
  const pick = async (f: File) => {
    // reduz a foto para 160 px (fica dentro do perfil, sem servidor de arquivos)
    const img = await createImageBitmap(f);
    const c = document.createElement('canvas'); c.width = c.height = 160;
    const s = Math.min(img.width, img.height);
    c.getContext('2d')!.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 160, 160);
    setAvatar(c.toDataURL('image/jpeg', 0.82));
  };
  return (
    <Modal title="Seu perfil" onClose={onClose}>
      <div className="form">
        <div className="prow"><Avatar name={name} src={avatar} size={72} /><label className="btn small">Trocar foto<input type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && pick(e.target.files[0])} data-testid="avatar-input" /></label>{avatar && <button className="link" onClick={() => setAvatar(null)}>remover</button>}</div>
        <label>Nome<input className="in" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} data-testid="profile-name" /></label>
        <p className="muted small">{me.email}</p>
        <button className="btn primary" disabled={busy || !name.trim()} data-testid="profile-save" onClick={async () => {
          setBusy(true);
          try { await cloud.updateUser({ data: { name: name.trim(), avatar } }); onSaved({ ...me, name: name.trim(), avatar }); toast('Perfil salvo', 'ok'); onClose(); }
          catch (e) { toast(humanAuth((e as Error).message), 'erro'); } finally { setBusy(false); }
        }}>Salvar</button>
        <button className="btn ghost" onClick={() => { cloud.signOut(); onClose(); toast('Você saiu da conta.'); }} data-testid="logout">Sair da conta</button>
      </div>
    </Modal>
  );
}

function NewPassword({ cloud, onClose }: { cloud: Cloud; onClose: () => void }) {
  const [p, setP] = useState('');
  return (
    <Modal title="Criar nova senha" onClose={onClose}>
      <form className="form" onSubmit={async (e) => { e.preventDefault(); try { await cloud.updateUser({ password: p }); toast('Senha alterada!', 'ok'); onClose(); } catch (er) { toast(humanAuth((er as Error).message), 'erro'); } }}>
        <label>Nova senha<input className="in" type="password" minLength={8} required value={p} onChange={(e) => setP(e.target.value)} autoComplete="new-password" /></label>
        <button className="btn primary">Salvar senha</button>
      </form>
    </Modal>
  );
}

function CreateRoom({ cloud, onClose }: { cloud: Cloud; onClose: () => void }) {
  const [name, setName] = useState('Reunião'); const [s, setS] = useState<RoomSettings>(DEFAULT_SETTINGS); const [busy, setBusy] = useState(false);
  const tog = (k: keyof RoomSettings, label: string) => <label className="sw"><input type="checkbox" checked={!!s[k]} onChange={(e) => setS({ ...s, [k]: e.target.checked })} data-testid={'set-' + k} /><span>{label}</span></label>;
  return (
    <Modal title="Nova reunião" onClose={onClose}>
      <form className="form" onSubmit={async (e) => {
        e.preventDefault(); setBusy(true);
        try { const r = await createRoom(cloud, name, s); remember(r.id, r.name); onClose(); go(`/room/${r.id}`); }
        catch (er) { toast((er as Error).message.replace(/^Supabase \d+: /, ''), 'erro'); } finally { setBusy(false); }
      }}>
        <label>Nome da sala<input className="in" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required data-testid="room-name" /></label>
        <label>Limite de participantes<input className="in" type="number" min={2} max={50} value={s.maxParticipants} onChange={(e) => setS({ ...s, maxParticipants: Number(e.target.value) })} data-testid="room-max" /></label>
        <p className="muted small">Até 6–8 pessoas a conexão é direta entre todos (melhor qualidade). Acima disso, recomendamos um servidor de mídia (veja o README).</p>
        {tog('requireName', 'Exigir nome antes de entrar')}
        {tog('allowScreen', 'Permitir compartilhar a tela')}
        {tog('allowMic', 'Permitir entrar com microfone')}
        {tog('allowCam', 'Permitir entrar com câmera')}
        <button className="btn primary" disabled={busy} data-testid="room-create">{busy ? 'Criando…' : 'Criar e entrar'}</button>
      </form>
    </Modal>
  );
}

export function Toasts() {
  const list = useToasts();
  return <div className="toasts" role="status" aria-live="polite">{list.map((t) => <div key={t.id} className={'toast ' + t.kind}>{t.text}</div>)}</div>;
}

export { save };
