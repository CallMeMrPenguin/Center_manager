import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';

interface SummaryTooltipCardProps {
  title: string;
  titleColor?: string;
  onClose?: () => void;
  whatItReflects: string;
  align?: 'left' | 'center' | 'right';
  alignRight?: boolean; // backwards compatibility
  children?: React.ReactNode;
  footer?: React.ReactNode;
}

export const SummaryTooltipCard: React.FC<SummaryTooltipCardProps> = ({
  title,
  titleColor = 'text-indigo-300',
  onClose,
  whatItReflects,
  align,
  alignRight = false,
  children,
  footer,
}) => {
  const resolvedAlign = align || (alignRight ? 'right' : 'center');

  const alignClasses =
    resolvedAlign === 'left'
      ? 'left-0 origin-bottom-left'
      : resolvedAlign === 'right'
      ? 'right-0 origin-bottom-right'
      : 'left-1/2 -translate-x-1/2 origin-bottom';

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: 6, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 4, scale: 0.96 }}
        transition={{ duration: 0.14, ease: 'easeOut' }}
        className={`absolute bottom-full mb-2.5 ${alignClasses} w-80 max-w-[calc(100vw-32px)] p-3.5 bg-white border-0 text-slate-800 text-xs rounded-2xl shadow-[0_12px_32px_rgba(15,23,42,0.14),0_2px_8px_rgba(15,23,42,0.06)] z-50 text-left font-sans space-y-2 pointer-events-auto select-none`}
      >
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
          <span className={`font-extrabold text-xs truncate ${titleColor.includes('-300') ? 'text-blue-600' : titleColor}`}>
            {title}
          </span>
          {onClose && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onClose();
              }}
              type="button"
              className="text-slate-400 hover:text-slate-700 transition cursor-pointer p-0.5 border-0 bg-transparent shrink-0"
            >
              <X size={13} />
            </button>
          )}
        </div>

        <div className="space-y-1 text-[11px]">
          <span className="font-extrabold block text-[10px] uppercase tracking-wider text-blue-600">
            Chỉ số này phản ánh gì
          </span>
          <p className="text-[11px] text-slate-600 leading-relaxed font-medium">{whatItReflects}</p>
        </div>

        {children}

        {footer && (
          <div className="pt-2 border-t border-slate-100 text-[10px] text-slate-500 space-y-1">
            {footer}
          </div>
        )}
      </motion.div>
    </AnimatePresence>
  );
};
