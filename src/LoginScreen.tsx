import { useState } from 'react';
import { createAccount, getSession, login, logout, normalizeUser } from '@/state/auth';
import { LogIn, UserPlus, LogOut, Stethoscope, AlertCircle } from 'lucide-react';

interface Props {
  onAuthed: (userKey: string) => void;
}

export default function LoginScreen({ onAuthed }: Props) {
  const session = getSession();
  const [mode, setMode] = useState<'login' | 'signup'>(session ? 'login' : 'login');
  const [user, setUser] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const sessionDisplay = session ? session : '';

  const submit = async () => {
    setError('');
    setBusy(true);
    const result = mode === 'login' ? await login(user, password) : await createAccount(user, password);
    setBusy(false);
    if (result.ok) onAuthed(result.userKey);
    else setError(result.error);
  };

  const logoutAndClear = () => {
    logout();
    setUser('');
    setPassword('');
    setMode('login');
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-sky-100 via-teal-50 to-emerald-100 p-4">
      <div className="w-full max-w-md rounded-[2rem] bg-white/95 p-7 shadow-2xl shadow-teal-200/60 ring-1 ring-teal-100 md:p-9">
        <div className="mb-1 flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-400 to-emerald-500 text-white shadow-lg shadow-teal-200">
            <Stethoscope className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-800">Simulador UBS</h1>
            <p className="text-sm font-semibold text-teal-600">Entre com sua conta para jogar</p>
          </div>
        </div>

        {session && (
          <p className="mb-4 mt-4 rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-800 ring-1 ring-emerald-200">
            Sessão ativa: <strong>{sessionDisplay}</strong>. Você pode entrar novamente ou sair para trocar de conta.
          </p>
        )}

        <div className="mt-5 space-y-4">
          <label className="block">
            <span className="mb-1 block text-sm font-extrabold text-slate-600">Usuário</span>
            <input
              value={user}
              onChange={(e) => setUser(e.target.value)}
              maxLength={24}
              placeholder="Ex.: dra.ana"
              autoComplete="username"
              className="w-full rounded-2xl border-2 border-slate-200 bg-slate-50 px-4 py-2.5 text-slate-700 transition placeholder:text-slate-300 focus:border-teal-400 focus:bg-white focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-extrabold text-slate-600">Senha (mínimo 4 caracteres)</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && submit()}
              maxLength={32}
              placeholder="••••"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              className="w-full rounded-2xl border-2 border-slate-200 bg-slate-50 px-4 py-2.5 text-slate-700 transition placeholder:text-slate-300 focus:border-teal-400 focus:bg-white focus:outline-none"
            />
          </label>

          {error && (
            <p className="flex items-start gap-2 rounded-2xl bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700 ring-1 ring-rose-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {error}
            </p>
          )}

          <button
            onClick={submit}
            disabled={busy || !normalizeUser(user) || password.length < 4}
            className={`flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-lg font-extrabold text-white shadow-lg shadow-teal-200 transition-all active:scale-[0.98] ${
              busy || !normalizeUser(user) || password.length < 4
                ? 'cursor-not-allowed bg-slate-300'
                : 'bg-gradient-to-r from-teal-400 to-emerald-400 hover:from-teal-500 hover:to-emerald-500'
            }`}
          >
            {mode === 'login' ? <LogIn className="h-5 w-5" /> : <UserPlus className="h-5 w-5" />}
            {mode === 'login' ? 'Entrar' : 'Criar conta'}
          </button>

          {mode === 'login' ? (
            <button onClick={() => { setMode('signup'); setError(''); }} className="w-full text-center text-sm font-extrabold text-teal-600 hover:text-teal-700">
              Não tem conta? Criar conta
            </button>
          ) : (
            <button onClick={() => { setMode('login'); setError(''); }} className="w-full text-center text-sm font-extrabold text-teal-600 hover:text-teal-700">
              Já tem conta? Entrar
            </button>
          )}

          {session && (
            <button
              onClick={logoutAndClear}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-100 py-3 text-sm font-extrabold text-slate-500 transition hover:bg-red-100 hover:text-red-500"
            >
              <LogOut className="h-4 w-4" /> Sair / Trocar conta
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
