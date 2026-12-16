import React from 'react';

export interface PageHeaderProps {
  title: string;
  breadcrumbs?: React.ReactNode;
  meta?: React.ReactNode;
  actions?: React.ReactNode;
  bordered?: boolean;
  className?: string;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  breadcrumbs,
  meta,
  actions,
  bordered = true,
  className = '',
}) => {
  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 sm:gap-4 shrink-0 ${
        bordered ? 'pb-3 border-b border-slate-200/80' : ''
      } ${className}`}
    >
      <div className="min-w-0">
        {breadcrumbs && (
          <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-blue-600 mb-0.5">
            {breadcrumbs}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 leading-tight">
            {title}
          </h1>
          {meta && <div className="flex flex-wrap items-center gap-1.5">{meta}</div>}
        </div>
      </div>

      {actions && (
        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 justify-end shrink-0">
          {actions}
        </div>
      )}
    </div>
  );
};

export default PageHeader;
