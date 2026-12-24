import React, { useState, useId } from 'react';
import { motion } from 'framer-motion';

export interface SegmentOption<T extends string = string> {
  value?: T;
  id?: T;
  label?: string | null;
  isLogo?: boolean;
  icon?: React.ComponentType<{ size: number; className?: string }> | React.ReactNode;
  badge?: string | number;
  disabled?: boolean;
}

export interface SegmentedControlProps<T extends string = string> {
  options?: SegmentOption<T>[];
  buttons?: SegmentOption<T>[];
  value?: T;
  activeId?: T;
  defaultActive?: T;
  onChange?: (val: T) => void;
  className?: string;
  activeColor?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  fit?: 'content' | 'fluid';
  fullWidth?: boolean;
  layoutId?: string;
}

export function SegmentedControl<T extends string = string>({
  options,
  buttons,
  value: controlledValue,
  activeId: controlledActiveId,
  defaultActive,
  onChange,
  className = '',
  activeColor,
  size = 'md',
  fit = 'content',
  fullWidth,
  layoutId,
}: SegmentedControlProps<T>) {
  const autoId = useId();
  const pillLayoutId = layoutId || `seg-pill-${autoId}`;

  const items = options || buttons || [];
  const initialVal =
    controlledValue ??
    controlledActiveId ??
    defaultActive ??
    (items.length > 0 ? (items[0].value ?? items[0].id) : undefined);

  const [internalVal, setInternalVal] = useState<T | undefined>(initialVal);
  const activeVal =
    controlledValue !== undefined
      ? controlledValue
      : controlledActiveId !== undefined
      ? controlledActiveId
      : internalVal;

  const handleButtonClick = (buttonVal: T, disabled?: boolean) => {
    if (disabled) return;
    if (controlledValue === undefined && controlledActiveId === undefined) {
      setInternalVal(buttonVal);
    }
    onChange?.(buttonVal);
  };

  const sizeConfig = {
    xs: { track: 'p-0.5 rounded-xl', btn: 'h-7 px-2.5 text-[11px] rounded-[10px]' },
    sm: { track: 'p-1 rounded-xl', btn: 'h-7 px-3 text-xs rounded-lg' },
    md: { track: 'p-1 rounded-xl', btn: 'h-8 px-3.5 text-xs rounded-lg' },
    lg: { track: 'p-1 rounded-2xl', btn: 'h-9 px-4 text-sm rounded-xl' },
  }[size];

  const isFluid = fit === 'fluid' || fullWidth;

  return (
    <div
      className={`relative ${
        isFluid ? 'flex w-full' : 'inline-flex'
      } items-center gap-0.5 bg-slate-100 border-0 select-none ${sizeConfig.track} ${className}`}
      role="group"
    >
      {items.map((opt, idx) => {
        const itemVal = (opt.value ?? opt.id ?? String(idx)) as T;
        const isActive = activeVal === itemVal;
        const disabled = opt.disabled;

        const renderIcon = () => {
          if (!opt.icon) return null;
          if (React.isValidElement(opt.icon)) {
            return <span className="shrink-0">{opt.icon}</span>;
          }
          if (typeof opt.icon === 'function') {
            const IconComp = opt.icon as React.ComponentType<{ size: number; className?: string }>;
            return <IconComp size={size === 'xs' ? 12 : 14} className="shrink-0" />;
          }
          return null;
        };

        return (
          <button
            key={itemVal}
            type="button"
            disabled={disabled}
            aria-pressed={isActive}
            onClick={() => handleButtonClick(itemVal, disabled)}
            className={`relative flex items-center justify-center font-bold transition-colors duration-150 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed border-0 whitespace-nowrap ${
              sizeConfig.btn
            } ${isFluid ? 'flex-1 min-w-0' : 'shrink-0'} ${
              isActive
                ? 'text-white font-extrabold'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/60 bg-transparent'
            }`}
          >
            {/* Anchored directly inside the active button via inset-0 so misalignment is impossible */}
            {isActive && (
              <motion.span
                layoutId={pillLayoutId}
                transition={{ type: 'spring', stiffness: 520, damping: 38, mass: 0.7 }}
                className={`absolute inset-0 pointer-events-none shadow-[0_2px_6px_rgba(37,99,235,0.25)] ${
                  sizeConfig.btn.split(' ').find((c) => c.startsWith('rounded')) || 'rounded-lg'
                } ${activeColor || 'bg-[#2563eb]'}`}
              />
            )}

            <span className="relative z-10 flex items-center justify-center gap-1.5 truncate">
              {renderIcon()}
              {opt.label && <span className="truncate">{opt.label}</span>}
              {opt.badge !== undefined && (
                <span
                  className={`px-1.5 py-0.2 rounded-md text-[10px] font-mono font-black ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-200/80 text-slate-600'
                  }`}
                >
                  {opt.badge}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export default SegmentedControl;
