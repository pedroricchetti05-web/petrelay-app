'use client';

import { useEffect, useState, FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { AppShell } from '@/components/layout/AppShell';
import { Card } from '@/components/ui/Card';
import { Input, Textarea } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { api, ApiError, uploadFile } from '@/lib/api';
import type { Category, Product } from '@/types';

const CONDITIONS: { value: 'NEW' | 'SEMI_NEW' | 'USED'; label: string }[] = [
  { value: 'NEW', label: 'Novo' },
  { value: 'SEMI_NEW', label: 'Seminovo' },
  { value: 'USED', label: 'Usado' },
];

export default function NewProductPage() {
  const router = useRouter();
  const [categories, setCategories] = useState<Category[]>([]);
  const [photos, setPhotos] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [form, setForm] = useState({
    categoryId: '',
    name: '',
    description: '',
    brand: '',
    model: '',
    quantity: '1',
    condition: 'NEW' as 'NEW' | 'SEMI_NEW' | 'USED',
    city: '',
    costValue: '',
    expirationDate: '',
    acceptsSale: false,
    salePrice: '',
    acceptsLoan: false,
    maxLoanDays: '30',
    acceptsTrade: false,
  });

  useEffect(() => {
    api.get<Category[]>('/categories').then(setCategories).catch(() => setCategories([]));
  }, []);

  function update<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handlePhoto(file: File) {
    if (photos.length >= 8) return;
    setUploading(true);
    try {
      const { url } = await uploadFile(file);
      setPhotos((p) => [...p, url]);
    } catch {
      setError('Falha ao enviar a foto. Tente novamente.');
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!form.acceptsSale && !form.acceptsLoan && !form.acceptsTrade) {
      setError('Selecione ao menos uma forma de negociação: venda, empréstimo ou troca.');
      return;
    }

    setLoading(true);
    try {
      const created = await api.post<Product>('/products', {
        categoryId: form.categoryId,
        name: form.name,
        description: form.description,
        brand: form.brand || undefined,
        model: form.model || undefined,
        quantity: Number(form.quantity),
        condition: form.condition,
        city: form.city,
        costValue: Number(form.costValue),
        expirationDate: form.expirationDate || undefined,
        acceptsSale: form.acceptsSale,
        salePrice: form.acceptsSale ? Number(form.salePrice) : undefined,
        acceptsLoan: form.acceptsLoan,
        maxLoanDays: form.acceptsLoan ? Number(form.maxLoanDays) : undefined,
        acceptsTrade: form.acceptsTrade,
        photoUrls: photos,
      });
      router.push(`/products/${created.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível criar o anúncio.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AppShell title="Anunciar produto">
      <form onSubmit={handleSubmit} className="space-y-6">
        <Card className="space-y-4">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Dados do produto</h2>
          <select
            required
            value={form.categoryId}
            onChange={(e) => update('categoryId', e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="">Selecione a categoria</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <Input label="Nome do produto" required value={form.name} onChange={(e) => update('name', e.target.value)} />
          <Textarea
            label="Descrição"
            required
            value={form.description}
            onChange={(e) => update('description', e.target.value)}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Marca" value={form.brand} onChange={(e) => update('brand', e.target.value)} />
            <Input label="Modelo" value={form.model} onChange={(e) => update('model', e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Quantidade"
              type="number"
              min={1}
              required
              value={form.quantity}
              onChange={(e) => update('quantity', e.target.value)}
            />
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium text-slate-700 dark:text-slate-200">Condição</span>
              <select
                value={form.condition}
                onChange={(e) => update('condition', e.target.value as typeof form.condition)}
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                {CONDITIONS.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <Input label="Cidade" required value={form.city} onChange={(e) => update('city', e.target.value)} />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Valor pago pelo produto (R$)"
              type="number"
              step="0.01"
              required
              hint="Usado como referência de responsabilidade em empréstimos."
              value={form.costValue}
              onChange={(e) => update('costValue', e.target.value)}
            />
            <Input
              label="Validade (opcional)"
              type="date"
              value={form.expirationDate}
              onChange={(e) => update('expirationDate', e.target.value)}
            />
          </div>
        </Card>

        <Card className="space-y-4">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Formas de negociação</h2>

          <label className="flex items-center justify-between rounded-xl border border-slate-100 p-3 text-sm dark:border-slate-800">
            <span>Aceita venda</span>
            <input type="checkbox" checked={form.acceptsSale} onChange={(e) => update('acceptsSale', e.target.checked)} />
          </label>
          {form.acceptsSale && (
            <Input
              label="Preço de venda (R$)"
              type="number"
              step="0.01"
              required
              value={form.salePrice}
              onChange={(e) => update('salePrice', e.target.value)}
            />
          )}

          <label className="flex items-center justify-between rounded-xl border border-slate-100 p-3 text-sm dark:border-slate-800">
            <span>Aceita empréstimo</span>
            <input type="checkbox" checked={form.acceptsLoan} onChange={(e) => update('acceptsLoan', e.target.checked)} />
          </label>
          {form.acceptsLoan && (
            <Input
              label="Prazo máximo de empréstimo (dias)"
              type="number"
              min={1}
              max={30}
              hint="Limite fixo do PetRelay: 30 dias."
              required
              value={form.maxLoanDays}
              onChange={(e) => update('maxLoanDays', e.target.value)}
            />
          )}

          <label className="flex items-center justify-between rounded-xl border border-slate-100 p-3 text-sm dark:border-slate-800">
            <span>Aceita troca</span>
            <input type="checkbox" checked={form.acceptsTrade} onChange={(e) => update('acceptsTrade', e.target.checked)} />
          </label>
        </Card>

        <Card className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Fotos (até 8)</h2>
          <div className="grid grid-cols-4 gap-2">
            {photos.map((url) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={url} src={url} alt="Foto do produto" className="h-16 w-16 rounded-lg object-cover" />
            ))}
          </div>
          {photos.length < 8 && (
            <label className="inline-block cursor-pointer rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold dark:bg-slate-800">
              {uploading ? 'Enviando…' : 'Adicionar foto'}
              <input
                type="file"
                className="hidden"
                accept="image/*"
                onChange={(e) => e.target.files?.[0] && handlePhoto(e.target.files[0])}
              />
            </label>
          )}
        </Card>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <Button type="submit" className="w-full" loading={loading}>
          Publicar anúncio
        </Button>
      </form>
    </AppShell>
  );
}
