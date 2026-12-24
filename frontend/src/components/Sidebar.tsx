import React, { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight, ChevronDown, FolderOpen, LogOut, KeyRound, Wrench } from 'lucide-react';
import { TAB_DEFINITIONS, TabDefinition } from '../config/tabs';
import { api } from '../api';
import { showToast } from './Toast';
import { AuthUser } from '../utils/authUtils';
import { Dock, DockItem, DockIcon, DockLabel } from './ui/dock';
import { ChangePasswordModal } from './ChangePasswordModal';
import { UserAvatar } from './avatar';

export const SECTIONS = [
  { id: 'none', label: '' },
  { id: 'main', label: 'Vận Hành' },
  { id: 'assessments', label: 'Học Vụ & Đề Thi' },
  { id: 'resources', label: 'Tài Nguyên' },
  { id: 'settings', label: 'Thiết Lập' },
] as const;

interface SidebarProps {
  isSidebarExpanded: boolean;
  toggleSidebar: () => void;
  activeTab: string;
  setActiveTab: (id: string) => void;
  orderedTabIds: string[];
  profileOpen: boolean;
  setProfileOpen: React.Dispatch<React.SetStateAction<boolean>>;
  profileRef: React.RefObject<HTMLDivElement | null>;
  currentUser: AuthUser | null;
  onLogout?: () => void;
  onPrefetchTab?: (id: string) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  isSidebarExpanded,
  toggleSidebar,
  activeTab,
  setActiveTab,
  orderedTabIds,
  profileOpen,
  setProfileOpen,
  profileRef,
  currentUser,
  onLogout,
  onPrefetchTab,
}) => {
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);
  const isStudent = currentUser?.role === 'student';

  const [toolsExpanded, setToolsExpanded] = useState<boolean>(() => {
    try {
      return localStorage.getItem('sidebar_tools_expanded') === 'true';
    } catch {
      return false;
    }
  });

  // Auto-open tools group if user navigates directly to one of its child tabs
  useEffect(() => {
    const activeDef = TAB_DEFINITIONS.find((t) => t.id === activeTab);
    if (activeDef?.collapsibleGroup === 'tools') {
      setToolsExpanded(true);
    }
  }, [activeTab]);

  const toggleToolsGroup = () => {
    setToolsExpanded((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('sidebar_tools_expanded', String(next));
      } catch {}
      return next;
    });
  };

  const sidebarTabs: TabDefinition[] = orderedTabIds
    .map((id) => TAB_DEFINITIONS.find((t) => t.id === id))
    .filter((t): t is TabDefinition => {
      if (!t) return false;
      if (t.hiddenInSidebar) return false;
      if (t.studentOnlyInSidebar && !isStudent) return false;
      return true;
    });

  const renderNavButton = (item: TabDefinition, nested = false) => {
    const Icon = item.icon;
    const isActive = activeTab === item.id;

    return (
      <button
        key={item.id}
        type="button"
        onMouseEnter={() => onPrefetchTab?.(item.id)}
        onTouchStart={() => onPrefetchTab?.(item.id)}
        onClick={() => setActiveTab(item.id)}
        className={`flex items-center w-full ${nested ? 'h-8 pl-7 pr-2.5' : 'h-9 px-2.5'} rounded-xl justify-start transition-colors duration-150 cursor-pointer shrink-0 border-0 ${
          isActive
            ? 'bg-blue-600 text-white font-black shadow-xs'
            : 'hover:bg-slate-100 text-slate-800'
        }`}
      >
        <div className="flex items-center justify-center shrink-0">
          <Icon
            size={nested ? 15 : 17}
            className={isActive ? 'text-white' : 'text-slate-500'}
          />
        </div>
        <span
          className={`${nested ? 'text-[11.5px]' : 'text-xs'} whitespace-nowrap overflow-hidden text-ellipsis ml-2.5 ${
            isActive ? 'text-white font-black' : 'text-slate-800 font-bold'
          }`}
        >
          {item.label}
        </span>
      </button>
    );
  };

  return (
    <aside
      style={{ overscrollBehaviorX: 'contain' }}
      className={`group/sidebar hidden md:flex relative ${
        isSidebarExpanded ? 'w-56' : 'w-16'
      } bg-white border-r border-slate-200 flex-col transition-all duration-200 select-none shrink-0 z-30 overflow-visible`}
    >
      {/* Hover-revealed concave right-edge notch + half-protruding collapse/expand button */}
      <div
        className="pointer-events-none opacity-0 group-hover/sidebar:opacity-100 focus-within:opacity-100 transition-opacity duration-200"
        aria-hidden={false}
      >
        {/* Concave inward border curve masking the straight border-r */}
        <svg
          width="18"
          height="64"
          viewBox="0 0 18 64"
          className="absolute right-[-1px] top-[24px] z-30 pointer-events-none overflow-visible"
          aria-hidden="true"
        >
          <path
            d="M 16.5 0 L 16.5 8 C 16.5 16, 1.5 17, 1.5 32 C 1.5 47, 16.5 48, 16.5 56 L 16.5 64 L 18 64 L 18 0 Z"
            fill="#f1f5f9"
          />
          <path
            d="M 16.5 0 L 16.5 8 C 16.5 16, 1.5 17, 1.5 32 C 1.5 47, 16.5 48, 16.5 56 L 16.5 64"
            fill="none"
            stroke="#e2e8f0"
            strokeWidth="1"
          />
        </svg>

        {/* Half-outside circular toggle button seated inside the concave curve */}
        <button
          type="button"
          onClick={toggleSidebar}
          className="pointer-events-none group-hover/sidebar:pointer-events-auto focus:pointer-events-auto absolute right-[-12px] top-[44px] z-40 w-6 h-6 rounded-full bg-white hover:bg-blue-50 text-slate-600 hover:text-blue-600 border-0 shadow-[0_2px_8px_rgba(15,23,42,0.14)] flex items-center justify-center transition-all duration-150 hover:scale-105 cursor-pointer"
          title={isSidebarExpanded ? 'Thu gọn thanh điều hướng' : 'Mở rộng thanh điều hướng'}
          aria-label={isSidebarExpanded ? 'Thu gọn thanh điều hướng' : 'Mở rộng thanh điều hướng'}
        >
          {isSidebarExpanded ? <ChevronLeft size={13} strokeWidth={2.6} /> : <ChevronRight size={13} strokeWidth={2.6} />}
        </button>
      </div>

      {/* Header logo */}
      <div className={`flex items-center ${isSidebarExpanded ? 'px-3 justify-start' : 'px-1 justify-center'} py-3 shrink-0 border-b border-slate-100 min-w-0`}>
        <div className="flex items-center min-w-0">
          <div className="h-8 w-8 rounded-xl overflow-hidden flex items-center justify-center shrink-0 bg-blue-50">
            <img src="/logo.png" alt="Center Manager Logo" className="h-full w-full object-contain" />
          </div>
          {isSidebarExpanded && (
            <div className="whitespace-nowrap overflow-hidden ml-2">
              <span className="text-xs font-black tracking-wide uppercase text-slate-900 block leading-none">
                EduPlatform
              </span>
              <span className="text-[8.5px] font-black tracking-[0.16em] uppercase text-blue-600 block mt-1">
                Center Manager
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Nav Menu */}
      <div className={`flex-1 overflow-y-auto min-h-0 ${isSidebarExpanded ? 'px-2' : 'px-1'} py-2 flex flex-col gap-1 scrollbar-thin`}>
        {isSidebarExpanded ? (
          SECTIONS.map((section, sIdx) => {
            const sectionItems = sidebarTabs.filter((t) => t.section === section.id);
            if (sectionItems.length === 0) return null;

            const directItems = sectionItems.filter((t) => !t.collapsibleGroup);
            const toolItems = sectionItems.filter((t) => t.collapsibleGroup === 'tools');
            const isAnyToolActive = toolItems.some((t) => t.id === activeTab);

            return (
              <React.Fragment key={section.id}>
                {sIdx > 0 && <div className="h-px bg-slate-100 mx-1.5 my-1 shrink-0" />}

                <div className="flex flex-col gap-0.5 shrink-0">
                  {section.label && (
                    <div className="px-2 text-[9.5px] font-black uppercase tracking-wider text-slate-400 whitespace-nowrap mt-1 mb-0.5">
                      {section.label}
                    </div>
                  )}

                  {directItems.map((item) => renderNavButton(item))}

                  {toolItems.length > 0 && (
                    <div className="flex flex-col gap-0.5">
                      <button
                        type="button"
                        onClick={toggleToolsGroup}
                        className={`flex items-center justify-between w-full h-9 px-2.5 rounded-xl transition-colors duration-150 cursor-pointer shrink-0 border-0 ${
                          isAnyToolActive && !toolsExpanded
                            ? 'bg-blue-50 text-blue-700 font-black'
                            : 'hover:bg-slate-100 text-slate-700 font-bold'
                        }`}
                      >
                        <div className="flex items-center min-w-0">
                          <Wrench size={16} className={isAnyToolActive ? 'text-blue-600' : 'text-slate-500'} />
                          <span className="text-xs ml-2.5 truncate">Công Cụ</span>
                          <span className="ml-1.5 text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-slate-100 text-slate-500">
                            {toolItems.length}
                          </span>
                        </div>
                        <ChevronDown
                          size={14}
                          className={`text-slate-400 transition-transform duration-200 ${toolsExpanded ? 'rotate-180' : ''}`}
                        />
                      </button>

                      {toolsExpanded && (
                        <div className="flex flex-col gap-0.5 mt-0.5">
                          {toolItems.map((tool) => renderNavButton(tool, true))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </React.Fragment>
            );
          })
        ) : (
          <Dock orientation="vertical" magnification={50} distance={85} className="w-full bg-transparent border-0 shadow-none p-0 gap-1">
            {SECTIONS.map((section, sIdx) => {
              const sectionItems = sidebarTabs.filter(
                (t) => t.section === section.id && (!t.collapsibleGroup || t.id === activeTab)
              );
              if (sectionItems.length === 0) return null;

              return (
                <React.Fragment key={section.id}>
                  {sIdx > 0 && <div className="w-7 h-px bg-slate-200 mx-auto my-1 shrink-0" />}
                  {sectionItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeTab === item.id;
                    return (
                      <DockItem
                        key={item.id}
                        isActive={isActive}
                        onMouseEnter={() => onPrefetchTab?.(item.id)}
                        onTouchStart={() => onPrefetchTab?.(item.id)}
                        onClick={() => setActiveTab(item.id)}
                      >
                        <DockIcon isActive={isActive}>
                          <Icon size={18} />
                        </DockIcon>
                        <DockLabel>{item.label}</DockLabel>
                      </DockItem>
                    );
                  })}
                </React.Fragment>
              );
            })}
          </Dock>
        )}
      </div>

      {/* User profile section */}
      <div className="shrink-0 mt-auto p-1.5 border-t border-slate-100 relative" ref={profileRef as any}>
        {profileOpen && (
          <div className="absolute z-[250] bg-white border border-slate-200 rounded-2xl shadow-xl p-1.5 animate-mac-dropdown bottom-full left-1 mb-2 w-52 origin-bottom">
            <div className="px-3 py-2 border-b border-slate-100 select-none mb-1">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">
                {currentUser?.rawRole || (currentUser?.role === 'admin' ? 'Quản trị viên' : isStudent ? 'Học sinh' : 'Tài khoản')}
              </p>
              <p className="text-xs font-extrabold text-slate-900 mt-0.5 truncate">
                {currentUser?.name || 'Center Manager'}
              </p>
              {currentUser?.username && (
                <p className="text-[10px] font-mono text-blue-600 mt-0.5 flex items-center gap-1.5">
                  <span>@{currentUser.username}</span>
                  {currentUser.className && (
                    <span className="px-1.5 py-0.2 rounded bg-blue-50 text-[9px] font-bold">
                      {currentUser.className}
                    </span>
                  )}
                </p>
              )}
            </div>

            {!isStudent && (
              <button
                type="button"
                onClick={async () => {
                  try {
                    await api.openWorkspaceFolder();
                    showToast('Đã mở thư mục workspace!', 'success');
                  } catch (err) {
                    showToast('Không thể mở: ' + err, 'error');
                  }
                  setProfileOpen(false);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100 hover:text-slate-900 rounded-xl transition cursor-pointer text-left border-0"
              >
                <FolderOpen className="h-4 w-4 text-slate-400 shrink-0" />
                <span>Mở thư mục Workspace</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setProfileOpen(false);
                setChangePasswordOpen(true);
              }}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100 hover:text-slate-900 rounded-xl transition cursor-pointer text-left border-0"
            >
              <KeyRound className="h-4 w-4 text-slate-400 shrink-0" />
              <span>Đổi mật khẩu</span>
            </button>

            {onLogout && (
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  onLogout();
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-50 rounded-xl transition cursor-pointer text-left border-0 border-t border-slate-100 mt-1 pt-2"
              >
                <LogOut className="h-4 w-4 text-rose-500 shrink-0" />
                <span>Đăng xuất</span>
              </button>
            )}
          </div>
        )}

        <ChangePasswordModal
          isOpen={changePasswordOpen}
          onClose={() => setChangePasswordOpen(false)}
        />

        <button
          type="button"
          onClick={() => setProfileOpen((prev) => !prev)}
          className={`${
            isSidebarExpanded ? 'w-full px-2 py-1.5 justify-start gap-2.5' : 'w-10 h-10 mx-auto p-0 justify-center'
          } flex items-center rounded-xl hover:bg-slate-100 text-slate-700 hover:text-slate-900 transition cursor-pointer border-0`}
          title={currentUser ? `${currentUser.name} (${currentUser.role})` : 'Tài khoản người dùng'}
        >
          <UserAvatar
            seed={currentUser?.username || currentUser?.name || 'center-admin'}
            name={currentUser?.name || 'User'}
            size="xs"
            rounded="lg"
          />
          {isSidebarExpanded && (
            <div className="flex flex-col text-left overflow-hidden min-w-0">
              <span className="text-xs font-black text-slate-900 truncate leading-tight">
                {currentUser?.name && currentUser.name.toLowerCase() !== 'admin' ? currentUser.name : 'Quản Trị Viên'}
              </span>
              <span className="text-[10px] font-semibold text-blue-600 truncate">
                {currentUser?.role === 'admin' || (currentUser?.name && currentUser.name.trim().toLowerCase().startsWith('quản trị'))
                  ? 'Quản trị hệ thống'
                  : (currentUser?.rawRole || 'Học sinh')}
              </span>
            </div>
          )}
        </button>
      </div>
    </aside>
  );
};
