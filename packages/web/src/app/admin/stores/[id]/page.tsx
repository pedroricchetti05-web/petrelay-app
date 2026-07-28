'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { FileText, Sparkles, Check, X, Mail } from 'lucide-react';
import { AdminShell } from '@/components/admin/AdminShell';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/Input';
import { StatusBadge } from '@/components/ui/Badge';
import { adminApi, AdminApiError, adminAssetUrl } from '@/lib/admin-api';
import { AdminStoreDetail, AiReviewReport, DOC_TYPE_LABELS, StoreDocumentType } from '@/types/admin';
import { buildEmailTemplate, EmailTemplateKind } from '@/lib/email-templates';

const EMAIL_TEMPLATE_LABELS: Record<EmailTemplateKind, string> = {
  APPROVED: 'Aprovado',
  REJECTED: 'Rejeitado',
  MISSING_DOCS: 'Documentação faltando',
};

const ORDER_TYPE_LABELS: Record<string, string> = { LOAN: 'Empréstimo', TRADE: 'Troca', SALE: 'Venda' };
const ORDER_STATUS_LABELS: Record<string, string> = {
  PENDING: 'Pendente',
  ACCEPTED: 'Aceito',
  REJECTED: 'Recusado',
  IN_PROGRESS: 'Em andamento',
  COMPLETED: 'Concluído',
  CANCELLED: 'Cancelado',
};

const RISK_STYLES: Record<AiReviewReport['riskLevel'], string> = {
  BAIXO: 'bg-emerald-50 text-emerald-700',
  MEDIO: 'bg-amber-50 text-amber-700',
  ALTO: 'bg-red-50 text-red-600',
};

function formatCurrency(value: number) {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export default function AdminStoreDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const storeId = params.id;

  const [data, setData] = useState<AdminStoreDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [decisionLoading, setDecisionLoading] = useState<'VERIFIED' | 'REJECTED' | null>(null);

  const [aiReport, setAiReport] = useState<AiReviewReport | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const [emailKind, setEmailKind] = useState<EmailTemplateKind | null>(null);
  const [emailSubject, setEmailSubject] = useState('');
  const [emailMessage, setEmailMessage] = useState('');
  const [emailLoading, setEmailLoading] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [emailSuccess, setEmailSuccess] = useState(false);

  function load() {
    adminApi
      .get<AdminStoreDetail>(`/admin/stores/${storeId}`)
      .then((res) => {
        setData(res);
        setNote(res.store.verificationNote ?? '');
      })
      .catch(() => setError('Não foi possível carregar os dados da loja.'));
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeId]);

  async function handleDecision(decision: 'VERIFIED' | 'REJECTED') {
    setDecisionLoading(decision);
    setError(null);
    try {
      await adminApi.patch(`/admin/stores/${storeId}/verification`, { decision, note: note || undefined });
      load();
    } catch (err) {
      setError(err instanceof AdminApiError ? err.message : 'Não foi possível registrar a decisão.');
    } finally {
      setDecisionLoading(null);
    }
  }

  async function handleAiReview() {
    setAiLoading(true);
    setAiError(null);
    setAiReport(null);
    try {
      const report = await adminApi.post<AiReviewReport>(`/admin/stores/${storeId}/ai-review`);
      setAiReport(report);
    } catch (err) {
      setAiError(
        err instanceof AdminApiError ? err.message : 'Não foi possível concluir a análise por IA agora.',
      );
    } finally {
      setAiLoading(false);
    }
  }

  function handleLoadTemplate(kind: EmailTemplateKind) {
    if (!data) return;
    const template = buildEmailTemplate(kind, {
      tradeName: data.store.tradeName,
      note: note || data.store.verificationNote,
      missingFields: aiReport?.missingFields,
    });
    setEmailKind(kind);
    setEmailSubject(template.subject);
    setEmailMessage(template.message);
    setEmailSuccess(false);
    setEmailError(null);
  }

  async function handleSendEmail() {
    setEmailLoading(true);
    setEmailError(null);
    setEmailSuccess(false);
    try {
      await adminApi.post(`/admin/stores/${storeId}/email`, {
        subject: emailSubject,
        message: emailMessage,
      });
      setEmailSuccess(true);
    } catch (err) {
      setEmailError(err instanceof AdminApiError ? err.message : 'Não foi possível enviar o email agora.');
    } finally {
      setEmailLoading(false);
    }
  }

  if (error && !data) {
    return (
      <AdminShell title="Loja">
        <p className="text-sm text-red-600">{error}</p>
      </AdminShell>
    );
  }

  if (!data) {
    return (
      <AdminShell title="Loja">
        <p className="text-sm text-muted dark:text-muted-dark">Carregando…</p>
      </AdminShell>
    );
  }

  const { store, metrics } = data;

  return (
    <AdminShell title={store.tradeName}>
      <button onClick={() => router.push('/admin/stores')} className="mb-4 text-xs font-semibold text-primary">
        ← Voltar para lojas
      </button>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <div className="mb-3 flex items-center justify-between">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">Dados de cadastro</p>
              <StatusBadge status={store.verificationStatus} />
            </div>
            <dl className="grid grid-cols-1 gap-x-4 gap-y-2 text-sm sm:grid-cols-2">
              <Row label="Razão social" value={store.name} />
              <Row label="Nome fantasia" value={store.tradeName} />
              <Row label="CNPJ" value={store.cnpj} />
              <Row label="E-mail" value={store.email} />
              <Row label="Telefone" value={store.phone ?? '—'} />
              <Row label="Cadastrada em" value={new Date(store.createdAt).toLocaleDateString('pt-BR')} />
              <Row label="Endereço" value={`${store.addressLine}, ${store.city} - ${store.state}, ${store.zipCode}`} full />
              <Row label="Veterinário responsável" value={store.vetName ?? '—'} />
              <Row label="CRMV" value={store.vetCrmv ?? '—'} />
            </dl>
          </Card>

          <Card>
            <p className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">Foto da fachada</p>
            {store.facadePhotoUrl ? (
              <a href={adminAssetUrl(store.facadePhotoUrl)} target="_blank" rel="noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={adminAssetUrl(store.facadePhotoUrl)}
                  alt="Fachada da loja"
                  className="h-48 w-full rounded-xl object-cover"
                />
              </a>
            ) : (
              <p className="text-sm text-red-600">
                Nenhuma foto de fachada enviada — obrigatória pela regra de verificação atual.
              </p>
            )}
          </Card>

          <Card>
            <p className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">Documentos enviados</p>
            {store.documents.length === 0 ? (
              <p className="text-sm text-muted dark:text-muted-dark">Nenhum documento enviado.</p>
            ) : (
              <div className="space-y-2">
                {store.documents.map((doc) => (
                  <a
                    key={doc.id}
                    href={adminAssetUrl(doc.fileUrl)}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-2 rounded-lg border border-slate-100 px-3 py-2 text-sm text-slate-700 hover:border-primary hover:text-primary dark:border-slate-800 dark:text-slate-200"
                  >
                    <FileText size={16} />
                    {DOC_TYPE_LABELS[doc.type as StoreDocumentType] ?? doc.type}
                  </a>
                ))}
              </div>
            )}
          </Card>

          <Card>
            <p className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">Equipe</p>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {store.users.map((u) => (
                <div key={u.id} className="flex items-center justify-between py-2 text-sm">
                  <div>
                    <p className="font-medium text-slate-900 dark:text-white">{u.name}</p>
                    <p className="text-xs text-muted dark:text-muted-dark">{u.email}</p>
                  </div>
                  <span className="text-xs text-muted dark:text-muted-dark">{u.role}</span>
                </div>
              ))}
            </div>
          </Card>

          <Card>
            <div className="mb-3 flex items-center justify-between">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">Análise por IA</p>
              <Button variant="secondary" onClick={handleAiReview} loading={aiLoading}>
                <Sparkles size={16} />
                Analisar cadastro
              </Button>
            </div>
            <p className="mb-3 text-xs text-muted dark:text-muted-dark">
              Consultiva — nunca aprova ou rejeita sozinha. Sinaliza veracidade dos dados, campos ausentes,
              inconsistências e problemas nos documentos/fachada para você decidir.
            </p>
            {aiError && <p className="text-sm text-red-600">{aiError}</p>}
            {aiReport && (
              <div className="space-y-3 rounded-lg border border-slate-100 p-3 dark:border-slate-800">
                <div className="flex flex-wrap items-center gap-3">
                  <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-semibold ${RISK_STYLES[aiReport.riskLevel]}`}>
                    Risco {aiReport.riskLevel.toLowerCase()}
                  </span>
                  <div className="flex flex-1 items-center gap-2 min-w-[140px]">
                    <span className="text-xs text-muted dark:text-muted-dark whitespace-nowrap">
                      Confiança do cliente
                    </span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className={
                          'h-full rounded-full ' +
                          (aiReport.trustScore >= 70 ? 'bg-emerald-500' : aiReport.trustScore >= 40 ? 'bg-amber-400' : 'bg-red-500')
                        }
                        style={{ width: `${Math.max(0, Math.min(100, aiReport.trustScore))}%` }}
                      />
                    </div>
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">{aiReport.trustScore}/100</span>
                  </div>
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-200">{aiReport.summary}</p>
                <ReportList title="Campos ausentes" items={aiReport.missingFields} />
                <ReportList title="Inconsistências" items={aiReport.inconsistencies} />
                <ReportList title="Problemas nos documentos" items={aiReport.documentIssues} />
                <div>
                  <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">Foto da fachada</p>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{aiReport.facadePhotoAssessment}</p>
                </div>
                <div className="rounded-lg bg-primary-light p-2.5 text-sm text-primary">
                  <strong>Recomendação:</strong> {aiReport.recommendation}
                </div>
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <p className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">Métricas</p>
            <dl className="space-y-2 text-sm">
              <Row label="Negociações concluídas" value={String(metrics.completedOrders)} />
              <Row label="Score de reputação" value={String(metrics.score)} />
              <Row label="Produtos anunciados" value={String(metrics.productCount)} />
              <Row
                label="Avaliação média"
                value={metrics.ratingAvg ? `${metrics.ratingAvg.toFixed(1)} (${metrics.reviewCount} avaliações)` : 'Sem avaliações'}
              />
              <Row label="Assinatura" value={`${formatCurrency(metrics.subscriptionPrice)}/mês`} />
            </dl>
          </Card>

          <Card>
            <p className="mb-2 text-sm font-semibold text-slate-900 dark:text-white">Negociações por tipo/status</p>
            <OrderBreakdown rows={[...metrics.ordersAsOwner, ...metrics.ordersAsRequester]} />
          </Card>

          <Card>
            <p className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">Decisão de verificação</p>
            <Textarea
              id="note"
              label="Nota (opcional)"
              placeholder="Ex.: documentos ok, aprovado. Ou: RG ilegível, pedir reenvio."
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
            <div className="mt-3 flex gap-2">
              <Button
                className="flex-1"
                onClick={() => handleDecision('VERIFIED')}
                loading={decisionLoading === 'VERIFIED'}
                disabled={decisionLoading !== null}
              >
                <Check size={16} />
                Aprovar
              </Button>
              <Button
                variant="danger"
                className="flex-1"
                onClick={() => handleDecision('REJECTED')}
                loading={decisionLoading === 'REJECTED'}
                disabled={decisionLoading !== null}
              >
                <X size={16} />
                Rejeitar
              </Button>
            </div>
          </Card>

          <Card>
            <p className="mb-1 text-sm font-semibold text-slate-900 dark:text-white">Enviar email para a loja</p>
            <p className="mb-3 text-xs text-muted dark:text-muted-dark">
              Para: <strong>{store.email}</strong>. Escolha um modelo pronto (pode editar tudo antes de enviar) ou
              escreva do zero.
            </p>
            <div className="mb-3 flex flex-wrap gap-2">
              {(Object.keys(EMAIL_TEMPLATE_LABELS) as EmailTemplateKind[]).map((kind) => (
                <button
                  key={kind}
                  type="button"
                  onClick={() => handleLoadTemplate(kind)}
                  className={
                    'rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ' +
                    (emailKind === kind
                      ? 'border-primary bg-primary-light text-primary'
                      : 'border-slate-200 text-slate-600 hover:border-primary hover:text-primary dark:border-slate-700 dark:text-slate-300')
                  }
                >
                  {EMAIL_TEMPLATE_LABELS[kind]}
                </button>
              ))}
            </div>
            <div className="space-y-3">
              <Input
                id="email-subject"
                label="Assunto"
                placeholder="Assunto do email"
                value={emailSubject}
                onChange={(e) => setEmailSubject(e.target.value)}
              />
              <Textarea
                id="email-message"
                label="Mensagem"
                placeholder="Escreva a mensagem para o lojista…"
                className="min-h-[180px]"
                value={emailMessage}
                onChange={(e) => setEmailMessage(e.target.value)}
              />
            </div>
            {emailError && <p className="mt-2 text-sm text-red-600">{emailError}</p>}
            {emailSuccess && <p className="mt-2 text-sm text-emerald-600">Email enviado com sucesso.</p>}
            <Button
              className="mt-3 w-full"
              onClick={handleSendEmail}
              loading={emailLoading}
              disabled={!emailSubject.trim() || !emailMessage.trim()}
            >
              <Mail size={16} />
              Enviar email
            </Button>
          </Card>
        </div>
      </div>
    </AdminShell>
  );
}

function Row({ label, value, full }: { label: string; value: string; full?: boolean }) {
  return (
    <div className={full ? 'sm:col-span-2' : undefined}>
      <dt className="text-xs text-muted dark:text-muted-dark">{label}</dt>
      <dd className="font-medium text-slate-800 dark:text-slate-100">{value}</dd>
    </div>
  );
}

function ReportList({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <div>
      <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">{title}</p>
      <ul className="mt-1 list-inside list-disc text-sm text-slate-600 dark:text-slate-300">
        {items.map((item, i) => (
          <li key={i}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

function OrderBreakdown({ rows }: { rows: { status: string; type: string; _count: number }[] }) {
  if (rows.length === 0) {
    return <p className="text-sm text-muted dark:text-muted-dark">Nenhuma negociação ainda.</p>;
  }
  return (
    <div className="space-y-1.5 text-sm">
      {rows.map((r, i) => (
        <div key={i} className="flex items-center justify-between">
          <span className="text-slate-600 dark:text-slate-300">
            {ORDER_TYPE_LABELS[r.type] ?? r.type} · {ORDER_STATUS_LABELS[r.status] ?? r.status}
          </span>
          <span className="font-semibold text-slate-700 dark:text-slate-200">{r._count}</span>
        </div>
      ))}
    </div>
  );
}
