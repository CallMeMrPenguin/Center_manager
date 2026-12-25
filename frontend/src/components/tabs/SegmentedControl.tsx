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
  flat?: boolean;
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
  flat = false,
}: SegmentedControlProps<T>) {
  const autoId = useId();
  const pillLayoutId = layoutId || `seg-pill-${autoId}`;
  const hoverLayoutId = `seg-hover-${autoId}`;

  const items = options || buttons || [];
  const initialVal =
    controlledValue ??
    controlledActiveId ??
    defaultActive ??
    (items.length > 0 ? (items[0].value ?? items[0].id) : undefined);

  const [internalVal, setInternalVal] = useState<T | undefined>(initialVal);
  const [hoveredVal, setHoveredVal] = useState<T | null>(null);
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
    xs: { track: 'p-0 rounded-full', btn: 'h-7 px-3 text-[11.5px] rounded-full', pillRadius: 'rounded-full' },
    sm: { track: 'p-0 rounded-full', btn: 'h-8 px-3.5 text-xs rounded-full', pillRadius: 'rounded-full' },
    md: { track: 'p-0 rounded-full', btn: 'h-9 px-4 text-xs rounded-full', pillRadius: 'rounded-full' },
    lg: { track: 'p-0 rounded-full', btn: 'h-10 px-4.5 text-sm rounded-full', pillRadius: 'rounded-full' },
  }[size];

  const isFluid = fit === 'fluid' || fullWidth;

  return (
    <div
      onMouseLeave={() => setHoveredVal(null)}
      className={`relative overflow-hidden ${
        isFluid ? 'flex w-full' : 'inline-flex'
      } items-center gap-0 border-0 select-none ${
        flat
          ? 'bg-slate-100/80 shadow-none'
          : 'bg-white shadow-[0_2px_10px_rgba(15,23,42,0.09),0_1px_2px_rgba(15,23,42,0.05)]'
      } ${sizeConfig.track} ${className}`}
      role="group"
    >
      {items.map((opt, idx) => {
        const itemVal = (opt.value ?? opt.id ?? String(idx)) as T;
        const isActive = activeVal === itemVal;
        const isHovered = hoveredVal === itemVal && !opt.disabled;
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
            onMouseEnter={() => !disabled && setHoveredVal(itemVal)}
            onFocus={() => !disabled && setHoveredVal(itemVal)}
            onClick={() => handleButtonClick(itemVal, disabled)}
            className={`relative flex items-center justify-center transition-colors duration-150 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed border-0 whitespace-nowrap bg-transparent ${
              sizeConfig.btn
            } ${isFluid ? 'flex-1 min-w-0' : 'shrink-0'} ${
              isActive
                ? 'text-white font-black'
                : isHovered
                ? 'text-blue-700 font-extrabold'
                : 'text-slate-700 font-bold'
            }`}
          >
            {/* Range Date Picker sliding hover pill (flush edge-to-edge) */}
            {isHovered && !isActive && (
              <motion.span
                layoutId={hoverLayoutId}
                transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                className={`absolute inset-0 pointer-events-none bg-slate-200/85 ${sizeConfig.pillRadius}`}
              />
            )}

            {/* High-contrast solid active pill (flush edge-to-edge) */}
            {isActive && (
              <motion.span
                layoutId={pillLayoutId}
                transition={{ type: 'spring', stiffness: 520, damping: 36, mass: 0.7 }}
                className={`absolute inset-0 pointer-events-none ${
                  sizeConfig.pillRadius
                } ${activeColor || 'bg-blue-600'}`}
              />
            )}

            <span className="relative z-10 flex items-center justify-center gap-1.5 truncate">
              {renderIcon()}
              {opt.label && <span className="truncate">{opt.label}</span>}
              {opt.badge !== undefined && (
                <span
                  className={`px-1.5 py-0.2 rounded-md text-[10px] font-mono font-black ${
                    isActive
                      ? 'bg-white/25 text-white'
                      : 'bg-slate-100 text-slate-700'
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
