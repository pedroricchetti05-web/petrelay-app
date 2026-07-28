'use client';

import { useState, FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { api, ApiError, assetUrl, uploadFile } from '@/lib/api';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';

type DocType = 'OWNER_ID' | 'SOCIAL_CONTRACT' | 'CONTROLLED_PRODUCTS_AUTH';

const DOC_LABELS: Record<DocType, string> = {
  OWNER_ID: 'Documento do proprietário (RG/CNH)',
  SOCIAL_CONTRACT: 'Contrato social',
  CONTROLLED_PRODUCTS_AUTH: 'Autorização para produtos controlados',
};

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    ownerName: '',
    email: '',
    password: '',
    phone: '',
    cnpj: '',
    name: '',
    tradeName: '',
    addressLine: '',
    city: '',
    state: '',
    zipCode: '',
    hasVet: false,
    vetName: '',
    vetCrmv: '',
  });
  const [documents, setDocuments] = useState<Partial<Record<DocType, string>>>({});
  const [facadePhotoUrl, setFacadePhotoUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState<DocType | 'FACADE' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  function update<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleUpload(type: DocType, file: File) {
    setUploading(type);
    try {
      const { url } = await uploadFile(file);
      setDocuments((d) => ({ ...d, [type]: url }));
    } catch {
      setError('Falha ao enviar o documento. Tente novamente.');
    } finally {
      setUploading(null);
    }
  }

  async function handleFacadeUpload(file: File) {
    setUploading('FACADE');
    try {
      const { url } = await uploadFile(file);
      setFacadePhotoUrl(url);
    } catch {
      setError('Falha ao enviar a foto da fachada. Tente novamente.');
    } finally {
      setUploading(null);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    // Foto da fachada é obrigatória: ajuda a confirmar que a loja é um estabelecimento real
    // (usada na análise de IA do admin) e depois fica visível pra quem for retirar mercadoria.
    if (!facadePhotoUrl) {
      setError('Envie uma foto da fachada da loja.');
      return;
    }

    // Regra de verificação: sem veterinário responsável, é obrigatório anexar
    // ao menos a autorização de produtos controlados.
    if (!form.hasVet && !documents.CONTROLLED_PRODUCTS_AUTH) {
      setError('Sem veterinário responsável, anexe a autorização para produtos controlados.');
      return;
    }

    setLoading(true);
    try {
      await api.post(
        '/auth/register',
        {
          ownerName: form.ownerName,
          email: form.email,
          password: form.password,
          phone: form.phone || undefined,
          cnpj: form.cnpj,
          name: form.name,
          tradeName: form.tradeName,
          addressLine: form.addressLine,
          city: form.city,
          state: form.state,
          zipCode: form.zipCode,
          facadePhotoUrl,
          vetName: form.hasVet ? form.vetName : undefined,
          vetCrmv: form.hasVet ? form.vetCrmv : undefined,
          documents: Object.entries(documents).map(([type, fileUrl]) => ({ type, fileUrl })),
        },
        { auth: false },
      );
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível concluir o cadastro.');
    } finally {
      setLoading(false);
    }
  }

  if (submitted) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <Card className="max-w-sm text-center">
          <h1 className="text-lg font-semibold">Cadastro em análise</h1>
          <p className="mt-2 text-sm text-muted dark:text-muted-dark">
            Recebemos os dados da sua loja. Assim que a verificação for concluída, você poderá negociar
            normalmente. Enquanto isso, já dá para explorar o marketplace.
          </p>
          <Button className="mt-4 w-full" onClick={() => router.push('/login')}>
            Ir para o login
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-10">
      <h1 className="text-2xl font-bold text-primary">Cadastre sua loja</h1>
      <p className="mt-1 text-sm text-muted dark:text-muted-dark">
        O PetRelay é exclusivo para lojistas verificados — petshops, clínicas e agropets.
      </p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-6">
        <Card className="space-y-4">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Responsável pela conta</h2>
          <Input label="Nome completo" required value={form.ownerName} onChange={(e) => update('ownerName', e.target.value)} />
          <Input label="E-mail" type="email" required value={form.email} onChange={(e) => update('email', e.target.value)} />
          <Input label="Senha" type="password" required minLength={8} value={form.password} onChange={(e) => update('password', e.target.value)} />
          <Input label="Telefone" value={form.phone} onChange={(e) => update('phone', e.target.value)} />
        </Card>

        <Card className="space-y-4">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Dados da loja</h2>
          <Input label="CNPJ" required placeholder="00.000.000/0000-00" value={form.cnpj} onChange={(e) => update('cnpj', e.target.value)} />
          <Input label="Razão social" required value={form.name} onChange={(e) => update('name', e.target.value)} />
          <Input label="Nome fantasia" required value={form.tradeName} onChange={(e) => update('tradeName', e.target.value)} />
          <Input label="Endereço" required value={form.addressLine} onChange={(e) => update('addressLine', e.target.value)} />
          <div className="grid grid-cols-3 gap-3">
            <Input label="Cidade" required value={form.city} onChange={(e) => update('city', e.target.value)} />
            <Input label="UF" required maxLength={2} value={form.state} onChange={(e) => update('state', e.target.value.toUpperCase())} />
            <Input label="CEP" required value={form.zipCode} onChange={(e) => update('zipCode', e.target.value)} />
          </div>
        </Card>

        <Card className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Foto da fachada</h2>
          <p className="text-xs text-muted dark:text-muted-dark">
            Obrigatória — ajuda a confirmar que sua loja é um estabelecimento real e, depois, ajuda outros
            lojistas a reconhecer o local na hora de retirar mercadoria.
          </p>
          {facadePhotoUrl ? (
            <div className="space-y-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={assetUrl(facadePhotoUrl)}
                alt="Foto da fachada"
                className="h-40 w-full rounded-xl object-cover"
              />
              <label className="block w-full cursor-pointer rounded-lg bg-slate-100 px-3 py-1.5 text-center text-xs font-semibold dark:bg-slate-800">
                {uploading === 'FACADE' ? 'Enviando…' : 'Trocar foto'}
                <input
                  type="file"
                  className="hidden"
                  accept="image/*"
                  onChange={(e) => e.target.files?.[0] && handleFacadeUpload(e.target.files[0])}
                />
              </label>
            </div>
          ) : (
            <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-200 p-6 text-center dark:border-slate-700">
              <span className="text-sm font-semibold">
                {uploading === 'FACADE' ? 'Enviando…' : 'Selecionar foto da fachada'}
              </span>
              <span className="text-xs text-muted dark:text-muted-dark">JPG, PNG ou WEBP</span>
              <input
                type="file"
                className="hidden"
                accept="image/*"
                onChange={(e) => e.target.files?.[0] && handleFacadeUpload(e.target.files[0])}
              />
            </label>
          )}
        </Card>

        <Card className="space-y-4">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Veterinário responsável</h2>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.hasVet} onChange={(e) => update('hasVet', e.target.checked)} />
            Minha loja tem um veterinário responsável
          </label>
          {form.hasVet ? (
            <div className="grid grid-cols-2 gap-3">
              <Input label="Nome do veterinário" value={form.vetName} onChange={(e) => update('vetName', e.target.value)} />
              <Input label="CRMV" value={form.vetCrmv} onChange={(e) => update('vetCrmv', e.target.value)} />
            </div>
          ) : (
            <p className="text-xs text-muted dark:text-muted-dark">
              Sem veterinário responsável, anexe abaixo a autorização para comercialização de produtos controlados.
            </p>
          )}
        </Card>

        <Card className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Documentos</h2>
          {(Object.keys(DOC_LABELS) as DocType[]).map((type) => (
              <div key={type} className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-slate-200 p-3 dark:border-slate-700">
                <div>
                  <p className="text-sm font-medium">{DOC_LABELS[type]}</p>
                  {documents[type] && <p className="text-xs text-emerald-600">Enviado ✓</p>}
                </div>
                <label className="cursor-pointer rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold dark:bg-slate-800">
                  {uploading === type ? 'Enviando…' : 'Selecionar'}
                  <input
                    type="file"
                    className="hidden"
                    accept="image/*,application/pdf"
                    onChange={(e) => e.target.files?.[0] && handleUpload(type, e.target.files[0])}
                  />
                </label>
              </div>
            ))}
        </Card>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <Button type="submit" className="w-full" loading={loading}>
          Enviar cadastro para verificação
        </Button>

        <p className="text-center text-sm text-muted dark:text-muted-dark">
          Já tem conta? <Link href="/login" className="font-semibold text-primary">Entrar</Link>
        </p>
      </form>
    </div>
  );
}
