'use client';

import { useState, FormEvent } from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';
import { ApiError } from '@/lib/api';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';

export default function LoginPage() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await login(email, password);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível entrar. Tente novamente.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 dark:bg-slate-950">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-primary">PetRelay</h1>
          <p className="mt-1 text-sm text-muted dark:text-muted-dark">
            O marketplace B2B entre lojistas do setor pet.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 rounded-card border border-slate-100 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <Input
            id="email"
            type="email"
            label="E-mail"
            placeholder="voce@sualoja.com.br"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <Input
            id="password"
            type="password"
            label="Senha"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={8}
          />
          {error && <p className="text-sm text-red-600">{error}</p>}
          <Button type="submit" className="w-full" loading={loading}>
            Entrar
          </Button>
        </form>

        <p className="text-center text-sm text-muted dark:text-muted-dark">
          Ainda não tem cadastro?{' '}
          <Link href="/register" className="font-semibold text-primary">
            Cadastre sua loja
          </Link>
        </p>
      </div>
    </div>
  );
}
