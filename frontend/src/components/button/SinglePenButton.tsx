import React from 'react';
import { SinglePenButtonProps } from './types';

/**
 * Unified Minimalist Edit Action Button (replaces clunky circular pen icon).
 * Delete actions live inside the edit modal.
 */
export const EditActionButton: React.FC<SinglePenButtonProps> = ({
  onClick,
  title = 'Chỉnh sửa bản ghi (Xóa nằm trong cửa sổ chỉnh sửa)',
  label = 'Sửa',
  size: _size,
  className = '',
  disabled = false,
  ...props
}) => {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={`inline-flex items-center justify-center h-7 px-2.5 rounded-lg bg-slate-100/90 hover:bg-blue-600 text-slate-600 hover:text-white text-[11px] font-bold tracking-tight transition-colors duration-150 cursor-pointer border-0 shadow-none active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed shrink-0 ${className}`}
      {...props}
    >
      {label}
    </button>
  );
};

// Backwards-compatible alias
export const SinglePenButton = EditActionButton;
export default EditActionButton;
