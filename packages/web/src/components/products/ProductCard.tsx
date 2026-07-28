import Link from 'next/link';
import { Product } from '@/types';

const TYPE_TAGS: { key: keyof Pick<Product, 'acceptsSale' | 'acceptsLoan' | 'acceptsTrade'>; label: string }[] = [
  { key: 'acceptsSale', label: 'Venda' },
  { key: 'acceptsLoan', label: 'Empréstimo' },
  { key: 'acceptsTrade', label: 'Troca' },
];

export function ProductCard({ product }: { product: Product }) {
  const cover = product.photos?.[0]?.url;

  return (
    <Link
      href={`/products/${product.id}`}
      className="flex gap-3 rounded-card border border-slate-100 bg-white p-3 shadow-card transition-transform hover:-translate-y-0.5 dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-800">
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={cover} alt={product.name} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-xs text-muted">Sem foto</div>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col justify-between">
        <div>
          <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{product.name}</p>
          <p className="truncate text-xs text-muted dark:text-muted-dark">
            {product.store?.tradeName} · {product.city}
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {TYPE_TAGS.filter((t) => product[t.key]).map((t) => (
            <span key={t.key} className="rounded-full bg-primary-light px-2 py-0.5 text-[11px] font-medium text-primary">
              {t.label}
            </span>
          ))}
        </div>
      </div>
    </Link>
  );
}
