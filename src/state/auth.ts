// Autenticação local simples: contas + sessão no localStorage, senha nunca em texto puro
export interface Account {
  userKey: string; // nome normalizado (minúsculas, sem espaços extras)
  display: string; // nome como digitado
  hash: string; // SHA-256 da senha
}

const ACCOUNTS_KEY = 'simulador_ubs_accounts';
const SESSION_KEY = 'simulador_ubs_session';

export const profileKey = (userKey: string) => `simulador_ubs_profile_${userKey}`;

export function normalizeUser(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, '');
}

export async function hashPassword(password: string): Promise<string> {
  const data = new TextEncoder().encode(password);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function getAccounts(): Account[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    return raw ? (JSON.parse(raw) as Account[]) : [];
  } catch {
    return [];
  }
}

function saveAccounts(accounts: Account[]) {
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    /* armazenamento indisponível */
  }
}

export function getSession(): string | null {
  try {
    return localStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

export function setSession(userKey: string | null) {
  try {
    if (userKey) localStorage.setItem(SESSION_KEY, userKey);
    else localStorage.removeItem(SESSION_KEY);
  } catch {
    /* armazenamento indisponível */
  }
}

export type LoginResult = { ok: true; userKey: string } | { ok: false; error: string };

export async function createAccount(rawUser: string, password: string): Promise<LoginResult> {
  const userKey = normalizeUser(rawUser);
  if (userKey.length < 3) return { ok: false, error: 'O nome de usuário precisa ter pelo menos 3 caracteres.' };
  if (password.length < 4) return { ok: false, error: 'A senha precisa ter pelo menos 4 caracteres.' };
  const accounts = getAccounts();
  if (accounts.some((a) => a.userKey === userKey)) {
    return { ok: false, error: 'Este nome de usuário já existe. Tente entrar ou escolher outro nome.' };
  }
  const hash = await hashPassword(password);
  const display = rawUser.trim();
  accounts.push({ userKey, display, hash });
  saveAccounts(accounts);
  setSession(userKey);
  return { ok: true, userKey };
}

export async function login(rawUser: string, password: string): Promise<LoginResult> {
  const userKey = normalizeUser(rawUser);
  const account = getAccounts().find((a) => a.userKey === userKey);
  if (!account) return { ok: false, error: 'Usuário não encontrado. Crie uma conta para começar a jogar.' };
  const hash = await hashPassword(password);
  if (hash !== account.hash) return { ok: false, error: 'Senha incorreta. Tente novamente.' };
  setSession(userKey);
  return { ok: true, userKey };
}

export function logout() {
  setSession(null);
}
