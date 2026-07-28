import { InputHTMLAttributes, TextareaHTMLAttributes, forwardRef } from 'react';
import clsx from 'clsx';

interface FieldWrapperProps {
  label?: string;
  hint?: string;
  error?: string;
}

const baseFieldClasses =
  'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & FieldWrapperProps>(
  ({ label, hint, error, className, id, ...props }, ref) => (
    <label className="flex flex-col gap-1.5" htmlFor={id}>
      {label && <span className="text-sm font-medium text-slate-700 dark:text-slate-200">{label}</span>}
      <input
        ref={ref}
        id={id}
        className={clsx(baseFieldClasses, error && 'border-red-400 focus:ring-red-200', className)}
        {...props}
      />
      {error ? (
        <span className="text-xs text-red-600">{error}</span>
      ) : hint ? (
        <span className="text-xs text-muted dark:text-muted-dark">{hint}</span>
      ) : null}
    </label>
  ),
);
Input.displayName = 'Input';

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement> & FieldWrapperProps
>(({ label, hint, error, className, id, ...props }, ref) => (
  <label className="flex flex-col gap-1.5" htmlFor={id}>
    {label && <span className="text-sm font-medium text-slate-700 dark:text-slate-200">{label}</span>}
    <textarea
      ref={ref}
      id={id}
      className={clsx(baseFieldClasses, 'min-h-[96px] resize-y', error && 'border-red-400', className)}
      {...props}
    />
    {error ? (
      <span className="text-xs text-red-600">{error}</span>
    ) : hint ? (
      <span className="text-xs text-muted dark:text-muted-dark">{hint}</span>
    ) : null}
  </label>
));
Textarea.displayName = 'Textarea';
