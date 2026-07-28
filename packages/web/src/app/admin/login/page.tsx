'use client';

import { useState, FormEvent } from 'react';
import { ShieldCheck } from 'lucide-react';
import { useAdminAuth } from '@/lib/admin-auth-context';
import { AdminApiError } from '@/lib/admin-api';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';

export default function AdminLoginPage() {
  const { login } = useAdminAuth();
  const [loginValue, setLoginValue] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await login(loginValue, password);
    } catch (err) {
      setError(err instanceof AdminApiError ? err.message : 'Não foi possível entrar. Tente novamente.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center text-white">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/20 text-primary">
            <ShieldCheck size={24} />
          </div>
          <h1 className="text-xl font-bold">Painel Administrativo</h1>
          <p className="mt-1 text-sm text-slate-400">Acesso restrito — PetRelay</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 rounded-card border border-slate-800 bg-slate-900 p-6 shadow-card">
          <Input
            id="admin-login"
            label="Login"
            placeholder="Seu login de administrador"
            value={loginValue}
            onChange={(e) => setLoginValue(e.target.value)}
            autoComplete="username"
            required
          />
          <Input
            id="admin-password"
            type="password"
            label="Senha"
            placeholder="••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
          {error && <p className="text-sm text-red-400">{error}</p>}
          <Button type="submit" className="w-full" loading={loading}>
            Entrar
          </Button>
        </form>

        <p className="text-center text-xs text-slate-500">
          Este painel é de uso exclusivo da administração do PetRelay.
        </p>
      </div>
    </div>
  );
}
