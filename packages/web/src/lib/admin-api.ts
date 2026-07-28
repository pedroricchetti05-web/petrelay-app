import { adminTokenStorage } from './admin-tokens';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api/v1';

export class AdminApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  auth?: boolean; // default true — desligar só pra POST /admin/auth/login
}

// Cliente HTTP próprio do painel admin: sem refresh rotation (sessão de 12h só reloga
// de novo), 401 limpa o token e manda pra tela de login. Deliberadamente mais simples que
// o `api` de loja — é um único usuário interno, não precisa da mesma robustez.
async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, auth = true } = options;

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (auth) {
    const token = adminTokenStorage.getAccessToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (res.status === 401 && auth) {
    adminTokenStorage.clear();
    if (typeof window !== 'undefined') window.location.href = '/admin/login';
    throw new AdminApiError('Sessão de administrador expirada.', 401);
  }

  if (!res.ok) {
    const data = await res.json().catch(() => null);
    const message = Array.isArray(data?.message) ? data.message.join(', ') : data?.message;
    throw new AdminApiError(message ?? 'Erro inesperado ao falar com o servidor.', res.status);
  }

  if (res.status === 204) return undefined as T;
  return res.json();
}

export const adminApi = {
  get: <T>(path: string, opts?: Omit<RequestOptions, 'method' | 'body'>) =>
    request<T>(path, { ...opts, method: 'GET' }),
  post: <T>(path: string, body?: unknown, opts?: Omit<RequestOptions, 'method' | 'body'>) =>
    request<T>(path, { ...opts, method: 'POST', body }),
  patch: <T>(path: string, body?: unknown, opts?: Omit<RequestOptions, 'method' | 'body'>) =>
    request<T>(path, { ...opts, method: 'PATCH', body }),
};

// Documentos (RG/CNH, contrato social...) são servidos estaticamente na raiz da API em
// /uploads/<arquivo> — fora do prefixo /api/v1 (ver main.ts: useStaticAssets roda antes do
// setGlobalPrefix). Por isso não dá pra só concatenar com API_URL; precisamos tirar o
// sufixo /api/v1 pra chegar na origem certa.
const API_ORIGIN = API_URL.replace(/\/api\/v1\/?$/, '');

export function adminAssetUrl(fileUrl: string): string {
  if (/^https?:\/\//.test(fileUrl)) return fileUrl;
  return `${API_ORIGIN}${fileUrl}`;
}
