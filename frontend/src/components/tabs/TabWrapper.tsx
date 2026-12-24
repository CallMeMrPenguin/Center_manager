import React, { Suspense, Component, ErrorInfo, ReactNode } from 'react';
import { TabDefinition } from '../../config/tabs';

export interface TabWrapperProps {
  tab: TabDefinition;
  isActive: boolean;
}

interface BoundaryState {
  hasError: boolean;
  retryKey: number;
}

class TabErrorBoundary extends Component<{ children: ReactNode; tabLabel: string }, BoundaryState> {
  state: BoundaryState = { hasError: false, retryKey: 0 };

  static getDerivedStateFromError(): Partial<BoundaryState> {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(`[TabErrorBoundary] Failed to render tab "${this.props.tabLabel}":`, error, info);
  }

  handleRetry = () => {
    this.setState((prev) => ({ hasError: false, retryKey: prev.retryKey + 1 }));
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-[#f1f5f9] p-6 text-center">
          <p className="text-sm font-bold text-slate-700">
            Không thể tải mục {this.props.tabLabel}.
          </p>
          <button
            type="button"
            onClick={this.handleRetry}
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs cursor-pointer border-0 transition"
          >
            Thử Lại
          </button>
        </div>
      );
    }

    return <React.Fragment key={this.state.retryKey}>{this.props.children}</React.Fragment>;
  }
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
      <TabErrorBoundary tabLabel={tab.label}>
        <Suspense
          fallback={
            <div className="flex h-full w-full items-center justify-center bg-transparent">
              <div className="w-7 h-7 rounded-full border-2 border-slate-300 border-t-blue-600 animate-spin" />
            </div>
          }
        >
          {tab.render({ isActive })}
        </Suspense>
      </TabErrorBoundary>
    </div>
  );
};

export default TabWrapper;
