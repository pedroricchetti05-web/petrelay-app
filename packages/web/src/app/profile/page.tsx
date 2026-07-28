'use client';

import { useEffect, useState, FormEvent } from 'react';
import { LogOut } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { StatusBadge } from '@/components/ui/Badge';
import { useAuth } from '@/lib/auth-context';
import { api, ApiError } from '@/lib/api';
import type { StoreProfile } from '@/types';

export default function ProfilePage() {
  const { store, logout, refreshStore } = useAuth();
  const [form, setForm] = useState({
    tradeName: '',
    phone: '',
    addressLine: '',
    city: '',
    state: '',
    zipCode: '',
    vetName: '',
    vetCrmv: '',
  });
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (store) {
      setForm({
        tradeName: store.tradeName,
        phone: store.phone ?? '',
        addressLine: store.addressLine,
        city: store.city,
        state: store.state,
        zipCode: store.zipCode,
        vetName: store.vetName ?? '',
        vetCrmv: store.vetCrmv ?? '',
      });
    }
  }, [store]);

  function update<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: value }));
    setSaved(false);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await api.patch<StoreProfile>('/stores/me', {
        tradeName: form.tradeName,
        phone: form.phone || undefined,
        addressLine: form.addressLine,
        city: form.city,
        state: form.state,
        zipCode: form.zipCode,
        vetName: form.vetName || undefined,
        vetCrmv: form.vetCrmv || undefined,
      });
      await refreshStore();
      setSaved(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível salvar as alterações.');
    } finally {
      setLoading(false);
    }
  }

  if (!store) {
    return (
      <AppShell title="Perfil">
        <p className="py-10 text-center text-sm text-muted dark:text-muted-dark">Carregando…</p>
      </AppShell>
    );
  }

  return (
    <AppShell title="Perfil da loja">
      <form onSubmit={handleSubmit} className="space-y-6">
        <Card className="space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h1 className="text-lg font-bold text-slate-900 dark:text-white">{store.name}</h1>
              <p className="text-xs text-muted dark:text-muted-dark">CNPJ {store.cnpj} · {store.email}</p>
            </div>
            <StatusBadge status={store.verificationStatus} />
          </div>
          {store.verificationStatus === 'PENDING' && (
            <p className="text-xs text-amber-600">
              Seu cadastro está em análise. Você poderá negociar assim que a verificação for concluída.
            </p>
          )}
        </Card>

        <Card className="space-y-4">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Dados da loja</h2>
          <Input label="Nome fantasia" required value={form.tradeName} onChange={(e) => update('tradeName', e.target.value)} />
          <Input label="Telefone" value={form.phone} onChange={(e) => update('phone', e.target.value)} />
          <Input label="Endereço" required value={form.addressLine} onChange={(e) => update('addressLine', e.target.value)} />
          <div className="grid grid-cols-3 gap-3">
            <Input label="Cidade" required value={form.city} onChange={(e) => update('city', e.target.value)} />
            <Input label="UF" required maxLength={2} value={form.state} onChange={(e) => update('state', e.target.value.toUpperCase())} />
            <Input label="CEP" required value={form.zipCode} onChange={(e) => update('zipCode', e.target.value)} />
          </div>
        </Card>

        <Card className="space-y-4">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Veterinário responsável</h2>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Nome do veterinário" value={form.vetName} onChange={(e) => update('vetName', e.target.value)} />
            <Input label="CRMV" value={form.vetCrmv} onChange={(e) => update('vetCrmv', e.target.value)} />
          </div>
        </Card>

        {error && <p className="text-sm text-red-600">{error}</p>}
        {saved && <p className="text-sm text-emerald-600">Alterações salvas.</p>}

        <Button type="submit" className="w-full" loading={loading}>
          Salvar alterações
        </Button>

        <Button type="button" variant="ghost" className="w-full" onClick={logout}>
          <LogOut size={16} />
          Sair da conta
        </Button>
      </form>
    </AppShell>
  );
}
