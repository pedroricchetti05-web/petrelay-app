import clsx from 'clsx';
import { OrderStatus, ProductStatus, VerificationStatus } from '@/types';

const STATUS_STYLES: Record<string, string> = {
  AVAILABLE: 'bg-emerald-50 text-emerald-700',
  RESERVED: 'bg-amber-50 text-amber-700',
  INACTIVE: 'bg-slate-100 text-slate-500',
  PENDING: 'bg-amber-50 text-amber-700',
  ACCEPTED: 'bg-blue-50 text-blue-700',
  IN_PROGRESS: 'bg-indigo-50 text-indigo-700',
  COMPLETED: 'bg-emerald-50 text-emerald-700',
  REJECTED: 'bg-red-50 text-red-600',
  CANCELLED: 'bg-slate-100 text-slate-500',
  VERIFIED: 'bg-emerald-50 text-emerald-700',
};

const STATUS_LABELS: Record<string, string> = {
  AVAILABLE: 'Disponível',
  RESERVED: 'Reservado',
  INACTIVE: 'Inativo',
  PENDING: 'Pendente',
  ACCEPTED: 'Aceito',
  IN_PROGRESS: 'Em andamento',
  COMPLETED: 'Concluído',
  REJECTED: 'Recusado',
  CANCELLED: 'Cancelado',
  VERIFIED: 'Verificada',
};

export function StatusBadge({ status }: { status: OrderStatus | ProductStatus | VerificationStatus }) {
  return (
    <span className={clsx('rounded-full px-2.5 py-1 text-xs font-semibold', STATUS_STYLES[status] ?? 'bg-slate-100 text-slate-500')}>
      {STATUS_LABELS[status] ?? status}
    </span>
  );
}
