import React from 'react';

export type KpiAccent = 'slate' | 'blue' | 'emerald' | 'amber' | 'rose' | 'purple' | 'cyan';

export interface KpiCardProps {
  label: string;
  value: React.ReactNode;
  suffix?: string;
  meta?: React.ReactNode;
  accent?: KpiAccent;
  onClick?: () => void;
  className?: string;
}

const ACCENT_MAP: Record<KpiAccent, { bar: string; label: string; value: string; meta: string }> = {
  slate: {
    bar: 'bg-slate-400',
    label: 'text-slate-500',
    value: 'text-slate-900',
    meta: 'text-slate-500',
  },
  blue: {
    bar: 'bg-blue-600',
    label: 'text-blue-700',
    value: 'text-slate-900',
    meta: 'text-blue-700',
  },
  emerald: {
    bar: 'bg-emerald-600',
    label: 'text-emerald-700',
    value: 'text-slate-900',
    meta: 'text-emerald-700',
  },
  amber: {
    bar: 'bg-amber-500',
    label: 'text-amber-700',
    value: 'text-slate-900',
    meta: 'text-amber-700',
  },
  rose: {
    bar: 'bg-rose-600',
    label: 'text-rose-700',
    value: 'text-slate-900',
    meta: 'text-rose-700',
  },
  purple: {
    bar: 'bg-purple-600',
    label: 'text-purple-700',
    value: 'text-slate-900',
    meta: 'text-purple-700',
  },
  cyan: {
    bar: 'bg-cyan-600',
    label: 'text-cyan-700',
    value: 'text-slate-900',
    meta: 'text-cyan-700',
  },
};

export const KpiCard: React.FC<KpiCardProps> = ({
  label,
  value,
  suffix,
  meta,
  accent = 'slate',
  onClick,
  className = '',
}) => {
  const palette = ACCENT_MAP[accent] || ACCENT_MAP.slate;
  const interactive = Boolean(onClick);

  return (
    <div
      onClick={onClick}
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      onKeyDown={
        interactive
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick?.();
              }
            }
          : undefined
      }
      className={`bg-white rounded-2xl p-4 sm:p-5 border-0 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.04)] flex flex-col justify-between gap-2 relative overflow-hidden transition-all duration-150 ${
        interactive ? 'cursor-pointer hover:-translate-y-0.5 hover:shadow-[0_8px_24px_-4px_rgba(15,23,42,0.10)]' : ''
      } ${className}`}
    >
      <div className={`absolute top-0 left-0 right-0 h-[3px] ${palette.bar}`} />

      <span className={`text-[10.5px] font-extrabold uppercase tracking-wider truncate ${palette.label}`}>
        {label}
      </span>

      <div className="flex items-baseline gap-1.5 min-w-0">
        <span className={`text-2xl sm:text-3xl font-black tracking-tight tabular-nums font-mono leading-none ${palette.value}`}>
          {value}
        </span>
        {suffix && (
          <span className="text-xs font-bold text-slate-400 font-mono shrink-0">{suffix}</span>
        )}
      </div>

      {meta && (
        <div className={`text-[11px] font-bold truncate ${palette.meta}`}>
          {meta}
        </div>
      )}
    </div>
  );
};

export default KpiCard;
