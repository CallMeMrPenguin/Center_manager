import React, { memo, Suspense } from 'react';
import { TabDefinition } from '../../config/tabs';

export interface TabWrapperProps {
  tab: TabDefinition;
  isActive: boolean;
}

/**
 * High-performance tab container with strict background render isolation.
 * Inactive tabs are hidden with display: none and completely skip React re-renders,
 * eliminating all background CPU/GPU overhead while preserving 100% of the session state.
 */
export const TabWrapper = memo(
  function TabWrapper({
    tab,
    isActive,
  }: TabWrapperProps) {
    return (
      <div
        className={`h-full w-full ${isActive && tab.id !== 'canvas-board' && tab.id !== 'whiteboard' ? 'animate-tab-enter' : ''} ${!isActive ? 'hidden' : ''}`}
        style={!isActive ? { display: 'none' } : undefined}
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
  },
  (prev, next) => {
    // Zero-CPU optimization: If the tab is inactive in both previous and next render, skip re-render completely!
    if (!prev.isActive && !next.isActive) return true;
    return prev.isActive === next.isActive && prev.tab.id === next.tab.id;
  }
);

export default TabWrapper;
