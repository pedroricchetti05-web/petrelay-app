// Token do painel administrativo fica separado do token de loja (chave própria no
// localStorage) — são duas sessões independentes, um navegador pode estar logado como
// loja e como admin ao mesmo tempo sem conflito.
const ADMIN_ACCESS_KEY = 'petrelay.admin.accessToken';

export const adminTokenStorage = {
  getAccessToken(): string | null {
    if (typeof window === 'undefined') return null;
    return window.localStorage.getItem(ADMIN_ACCESS_KEY);
  },
  setAccessToken(token: string) {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(ADMIN_ACCESS_KEY, token);
  },
  clear() {
    if (typeof window === 'undefined') return;
    window.localStorage.removeItem(ADMIN_ACCESS_KEY);
  },
};

// Decodifica o payload do JWT só pra exibir informação (ex.: login) na UI — a validação de
// verdade acontece no backend a cada requisição. Nunca confiar nisso pra autorização.
export function decodeAdminJwtPayload(token: string): { sub: string; role: string; exp: number } | null {
  try {
    const payload = token.split('.')[1];
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    return JSON.parse(json);
  } catch {
    return null;
  }
}
