import React, { Suspense } from 'react';
import { TabDefinition } from '../../config/tabs';

export interface TabWrapperProps {
  tab: TabDefinition;
  isActive: boolean;
}

/**
 * Tab container preserving state across visits without trapping React.lazy Suspense
 * inside a custom memo bailout during initial chunk hydration.
 */
export const TabWrapper: React.FC<TabWrapperProps> = ({ tab, isActive }) => {
  return (
    <div
      className={`h-full w-full ${
        isActive && tab.id !== 'canvas-board' && tab.id !== 'whiteboard' ? 'animate-tab-enter' : ''
      } ${!isActive ? 'hidden' : ''}`}
      style={!isActive ? { display: 'none' } : undefined}
      aria-hidden={!isActive}
    >
      <Suspense
        fallback={
          <div className="flex h-full w-full items-center justify-center bg-transparent">
            <div className="w-7 h-7 rounded-full border-2 border-slate-300 border-t-blue-600 animate-spin" />
          </div>
        }
      >
        {tab.render({ isActive })}
      </Suspense>
    </div>
  );
};

export default TabWrapper;
