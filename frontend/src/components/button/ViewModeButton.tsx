import React from 'react';
import { BarChart2, TrendingUp } from 'lucide-react';

export interface ViewModeButtonProps {
  currentMode: 'timeline' | 'distribution';
  onToggle: (nextMode: 'timeline' | 'distribution') => void;
  className?: string;
}

export const ViewModeButton: React.FC<ViewModeButtonProps> = ({
  currentMode,
  onToggle,
  className = '',
}) => {
  const isTimeline = currentMode === 'timeline';

  return (
    <button
      type="button"
      onClick={() => onToggle(isTimeline ? 'distribution' : 'timeline')}
      title={isTimeline ? 'Chuyển sang xem phổ điểm' : 'Chuyển sang xem tiến độ học tập'}
      className={`inline-flex items-center justify-center h-8 w-8 rounded-lg bg-slate-100/75 hover:bg-slate-100 text-slate-600 hover:text-blue-600 border-0 shadow-none transition cursor-pointer ${className}`}
    >
      {isTimeline ? <BarChart2 size={16} /> : <TrendingUp size={16} />}
    </button>
  );
};

export default ViewModeButton;
