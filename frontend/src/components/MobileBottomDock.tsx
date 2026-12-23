import React, { useState, useMemo } from 'react';
import { MoreHorizontal, X } from 'lucide-react';
import { TAB_DEFINITIONS, TabDefinition } from '../config/tabs';
import { isRealMobileDevice } from '../utils/deviceUtils';

interface MobileBottomDockProps {
  activeTab: string;
  setActiveTab: (id: string) => void;
  orderedTabIds: string[];
  isStudent?: boolean;
  onPrefetchTab?: (id: string) => void;
}

const PRIMARY_MOBILE_TAB_IDS = ['dashboard', 'classes', 'schedule', 'students'];

export const MobileBottomDock: React.FC<MobileBottomDockProps> = ({
  activeTab,
  setActiveTab,
  orderedTabIds,
  isStudent = false,
  onPrefetchTab,
}) => {
  const [moreOpen, setMoreOpen] = useState(false);

  const visibleDefs = useMemo(() => {
    return orderedTabIds
      .map((id) => TAB_DEFINITIONS.find((t) => t.id === id))
      .filter((t): t is TabDefinition => {
        if (!t) return false;
        if (t.hiddenInSidebar) return false;
        if (t.studentOnlyInSidebar && !isStudent) return false;
        return true;
      });
  }, [orderedTabIds, isStudent]);

  const primaryTabs = useMemo(() => {
    if (visibleDefs.length <= 4) return visibleDefs;
    const picked = PRIMARY_MOBILE_TAB_IDS
      .map((id) => visibleDefs.find((t) => t.id === id))
      .filter((t): t is TabDefinition => Boolean(t));
    if (picked.length < 4) {
      visibleDefs.forEach((t) => {
        if (picked.length < 4 && !picked.some((p) => p.id === t.id)) {
          picked.push(t);
        }
      });
    }
    return picked;
  }, [visibleDefs]);

  const overflowTabs = useMemo(() => {
    const primaryIds = new Set(primaryTabs.map((t) => t.id));
    return visibleDefs.filter((t) => !primaryIds.has(t.id));
  }, [visibleDefs, primaryTabs]);

  if (!isRealMobileDevice()) return null;

  const isOverflowActive = overflowTabs.some((t) => t.id === activeTab);

  return (
    <>
      {moreOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-end md:hidden"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="w-full bg-white rounded-t-2xl p-4 pb-6 shadow-2xl space-y-3 max-h-[70vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <span className="text-xs font-black uppercase tracking-wider text-slate-700">
                Thêm tính năng
              </span>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                className="p-1.5 rounded-lg bg-slate-100 text-slate-600 border-0 cursor-pointer"
                aria-label="Đóng"
              >
                <X size={15} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {overflowTabs.map((tab) => {
                const Icon = tab.icon;
                const isSelected = tab.id === activeTab;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(tab.id);
                      setMoreOpen(false);
                    }}
                    className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer border-0 text-left ${
                      isSelected
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-50 text-slate-800 hover:bg-slate-100'
                    }`}
                  >
                    <Icon size={16} className={isSelected ? 'text-white shrink-0' : 'text-slate-500 shrink-0'} />
                    <span className="truncate">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <nav className="fixed bottom-0 inset-x-0 z-40 md:hidden bg-white border-t border-slate-200 px-2 py-1.5 flex items-center justify-around select-none">
        {primaryTabs.map((tab) => {
          const Icon = tab.icon;
          const isSelected = tab.id === activeTab;
          return (
            <button
              key={tab.id}
              type="button"
              onTouchStart={() => onPrefetchTab?.(tab.id)}
              onClick={() => setActiveTab(tab.id)}
              className={`flex flex-col items-center justify-center gap-0.5 px-2.5 py-1 rounded-xl min-w-[60px] transition cursor-pointer border-0 ${
                isSelected ? 'text-blue-600 bg-blue-50 font-black' : 'text-slate-600 font-bold'
              }`}
            >
              <Icon size={18} strokeWidth={isSelected ? 2.4 : 2} />
              <span className="text-[10px] leading-tight truncate max-w-[68px]">{tab.label}</span>
            </button>
          );
        })}

        {overflowTabs.length > 0 && (
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className={`flex flex-col items-center justify-center gap-0.5 px-2.5 py-1 rounded-xl min-w-[60px] transition cursor-pointer border-0 ${
              isOverflowActive || moreOpen ? 'text-blue-600 bg-blue-50 font-black' : 'text-slate-600 font-bold'
            }`}
          >
            <MoreHorizontal size={18} />
            <span className="text-[10px] leading-tight">Thêm</span>
          </button>
        )}
      </nav>
    </>
  );
};
