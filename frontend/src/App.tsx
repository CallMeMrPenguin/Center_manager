import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { TAB_DEFINITIONS } from './config/tabs';
import { api } from './api';
import { Sidebar } from './components/Sidebar';
import { TabWrapper } from './components/TabWrapper';
import { MobileTopBar } from './components/MobileTopBar';
import { MobileBottomDock } from './components/MobileBottomDock';
import { showToast, AnimatedToastProvider } from './components/Toast';
import { ConfirmProvider } from './components/ConfirmDialog';
import { LoginPage } from './pages/auth/LoginPage';
import { AuthUser, getCurrentUser, clearAuthUser, getAuthToken, isTokenExpired } from './utils/authUtils';
import { useAutoDeploymentRefresh } from './hooks/useAutoDeploymentRefresh';
import { useWarmupDataCache } from './hooks/useWarmupDataCache';
import { useTabIdleWarmup } from './hooks/useTabIdleWarmup';
import { useUserRolePermissions } from './hooks/useUserRolePermissions';
import { ThemeProvider } from './context/ThemeContext';
import { FpsOverlay } from './components/FpsOverlay';
import { isRealMobileDevice } from './utils/deviceUtils';

function AppContent() {
  useAutoDeploymentRefresh();

  const [currentUser, setCurrentUser] = useState<AuthUser | null>(() => getCurrentUser());
  useWarmupDataCache(currentUser);

  const getInitialTab = (): string => {
    const user = getCurrentUser();
    const isStudent = user?.role === 'student';
    const rawPath = window.location.pathname.replace(/^\//, '').split('/')[0].trim();
    const rawHash = window.location.hash.replace(/^#\/?/, '').trim();
    const candidate = rawPath || rawHash;

    if (candidate && TAB_DEFINITIONS.some((t) => t.id === candidate)) {
      if (isStudent && candidate !== 'assignments' && candidate !== 'results') {
        return 'assignments';
      }
      return candidate;
    }
    return isStudent ? 'assignments' : 'dashboard';
  };

  const [activeTab, setActiveTab] = useState<string>(() => getInitialTab());
  const [visitedTabIds, setVisitedTabIds] = useState<Set<string>>(() => new Set([getInitialTab()]));
  const [navIndicator, setNavIndicator] = useState<'back' | 'forward' | null>(null);
  const historyIndexRef = useRef<number>(0);
  const navTimerRef = useRef<any>(null);

  // Clean up initial root '/' or legacy hash URL once on mount
  useEffect(() => {
    const expectedPath = `/${activeTab}`;
    if (window.location.pathname !== expectedPath || window.location.hash) {
      const target = `${expectedPath}${window.location.search || ''}`;
      window.history.replaceState({ tabId: activeTab, step: historyIndexRef.current }, '', target);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const handlePopState = (e: PopStateEvent) => {
      const path = window.location.pathname.replace(/^\//, '').split('/')[0].trim();
      const prevStep = historyIndexRef.current;
      const newStep = e.state?.step ?? (prevStep > 0 ? prevStep - 1 : 0);
      historyIndexRef.current = newStep;

      const direction: 'back' | 'forward' = newStep <= prevStep ? 'back' : 'forward';
      if (isRealMobileDevice()) {
        setNavIndicator(direction);
        if (navTimerRef.current) clearTimeout(navTimerRef.current);
        navTimerRef.current = setTimeout(() => setNavIndicator(null), 500);
      }

      if (path && TAB_DEFINITIONS.some((t) => t.id === path)) {
        if (currentUser?.role === 'student' && path !== 'assignments' && path !== 'results') {
          return;
        }
        setActiveTab(path);
        setVisitedTabIds((prev) => (prev.has(path) ? prev : new Set([...prev, path])));
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      if (navTimerRef.current) clearTimeout(navTimerRef.current);
    };
  }, [currentUser]);

  const handleSelectTab = (tabId: string) => {
    const targetPath = `/${tabId}`;
    // Always navigate to a clean tab path so query params never leak between tabs
    if (window.location.pathname !== targetPath || window.location.search) {
      historyIndexRef.current += 1;
      window.history.pushState({ tabId, step: historyIndexRef.current }, '', targetPath);
      window.dispatchEvent(new CustomEvent('app-url-changed', { detail: { newUrl: targetPath, pathname: targetPath, params: {} } }));
    }
    setActiveTab(tabId);
    setVisitedTabIds((prev) => {
      if (prev.has(tabId)) return prev;
      const next = new Set(prev);
      next.add(tabId);
      return next;
    });
  };

  useEffect(() => {
    const onNavigateTab = (e: Event) => {
      const tabId = (e as CustomEvent<{ tabId?: string }>).detail?.tabId;
      if (tabId && TAB_DEFINITIONS.some((t) => t.id === tabId)) {
        if (currentUser?.role === 'student' && tabId !== 'assignments' && tabId !== 'results') return;
        handleSelectTab(tabId);
      }
    };
    window.addEventListener('navigate-to-tab', onNavigateTab);
    return () => window.removeEventListener('navigate-to-tab', onNavigateTab);
  }, [currentUser]);

  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const [isSidebarExpanded, setIsSidebarExpanded] = useState<boolean>(() => {
    const saved = localStorage.getItem('sidebar_expanded');
    return saved !== null ? JSON.parse(saved) : true;
  });

  const toggleSidebar = () => {
    setIsSidebarExpanded((prev) => {
      const next = !prev;
      localStorage.setItem('sidebar_expanded', JSON.stringify(next));
      return next;
    });
  };

  const handleLogout = () => {
    clearAuthUser();
    setCurrentUser(null);
    setActiveTab('dashboard');
    setVisitedTabIds(new Set(['dashboard']));
    window.history.pushState({ tabId: 'dashboard' }, '', '/dashboard');
    showToast('Đã đăng xuất tài khoản', 'success');
  };

  useEffect(() => {
    const handleExpired = () => {
      clearAuthUser();
      setCurrentUser(null);
      setActiveTab('dashboard');
      setVisitedTabIds(new Set(['dashboard']));
      window.history.pushState({ tabId: 'dashboard' }, '', '/dashboard');
      showToast('Phiên làm việc đã hết hạn. Hệ thống đã tự động đăng xuất.', 'warning');
    };
    window.addEventListener('auth-session-expired', handleExpired);
    const timer = setInterval(() => {
      const token = getAuthToken();
      if (token && isTokenExpired(token)) handleExpired();
    }, 15000);
    return () => {
      window.removeEventListener('auth-session-expired', handleExpired);
      clearInterval(timer);
    };
  }, []);

  const handleLogin = (user: AuthUser) => {
    setCurrentUser(user);
    const targetTab = user.role === 'student' ? 'assignments' : 'dashboard';
    setActiveTab(targetTab);
    setVisitedTabIds(new Set([targetTab]));
    window.history.pushState({ tabId: targetTab }, '', `/${targetTab}`);
  };

  const { isAdmin, isStudent, allowedTabIds } = useUserRolePermissions(currentUser);
  const { prefetchTab } = useTabIdleWarmup({ currentUser, allowedTabIds });

  useEffect(() => {
    const uname = currentUser?.username;
    if (!uname) return;
    const ping = () => { api.pingHeartbeat(uname).catch(() => {}); };
    ping();
    const timer = setInterval(ping, 30000);
    return () => clearInterval(timer);
  }, [currentUser?.username]);

  useEffect(() => {
    if (!currentUser || isAdmin || allowedTabIds.length === 0) return;
    if (!allowedTabIds.includes(activeTab)) {
      const fallbackTab = allowedTabIds[0] || (isStudent ? 'assignments' : 'dashboard');
      setActiveTab(fallbackTab);
      setVisitedTabIds(new Set([fallbackTab]));
      window.history.replaceState({ tabId: fallbackTab }, '', `/${fallbackTab}`);
    }
  }, [currentUser, isAdmin, allowedTabIds, activeTab, isStudent]);

  if (!currentUser) {
    return <LoginPage onLogin={handleLogin} />;
  }

  const visibleTabIds = TAB_DEFINITIONS.map((t) => t.id).filter((id) => allowedTabIds.includes(id));
  const visibleTabs = TAB_DEFINITIONS.filter((t) => allowedTabIds.includes(t.id));
  const isMobile = isRealMobileDevice();

  return (
    <div className="relative flex flex-col h-full w-full bg-[#f1f5f9] text-slate-900 overflow-hidden font-sans select-none">
      <FpsOverlay />

      <AnimatePresence>
        {isMobile && navIndicator && (
          <motion.div
            initial={{ opacity: 0, x: navIndicator === 'back' ? -16 : 16, scale: 0.8 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: navIndicator === 'back' ? -16 : 16, scale: 0.8 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className={`fixed ${navIndicator === 'back' ? 'left-3' : 'right-3'} top-1/2 -translate-y-1/2 z-[9999] flex items-center justify-center w-11 h-11 rounded-full bg-white text-blue-600 shadow-lg border-0 pointer-events-none`}
            title={navIndicator === 'back' ? 'Quay lại tab trước' : 'Tiến tới tab sau'}
          >
            {navIndicator === 'back' ? <ChevronLeft size={24} strokeWidth={2.8} /> : <ChevronRight size={24} strokeWidth={2.8} />}
          </motion.div>
        )}
      </AnimatePresence>

      <MobileTopBar
        activeTab={activeTab}
        currentUser={currentUser}
        onLogout={handleLogout}
      />

      <div className="relative flex flex-row flex-1 overflow-hidden z-10 w-full min-w-0">
        <div className={`${isMobile ? 'hidden md:flex' : 'flex'} h-full shrink-0`}>
          <Sidebar
            isSidebarExpanded={isSidebarExpanded}
            toggleSidebar={toggleSidebar}
            activeTab={activeTab}
            setActiveTab={handleSelectTab}
            orderedTabIds={visibleTabIds}
            profileOpen={profileOpen}
            setProfileOpen={setProfileOpen}
            profileRef={profileRef}
            currentUser={currentUser}
            onLogout={handleLogout}
            onPrefetchTab={prefetchTab}
          />
        </div>

        <div className="flex-1 flex flex-col overflow-hidden bg-transparent w-full min-w-0">
          <main className="flex-1 overflow-hidden bg-[#f1f5f9] relative w-full min-w-0 pb-0">
            {visibleTabs.map((tab) => {
              if (!visitedTabIds.has(tab.id)) return null;
              return (
                <TabWrapper
                  key={tab.id}
                  tab={tab}
                  isActive={activeTab === tab.id}
                />
              );
            })}
          </main>
        </div>
      </div>

      <MobileBottomDock
        activeTab={activeTab}
        setActiveTab={handleSelectTab}
        orderedTabIds={visibleTabIds}
        isStudent={isStudent}
        onPrefetchTab={prefetchTab}
      />
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AnimatedToastProvider position="bottom-right">
        <ConfirmProvider>
          <AppContent />
        </ConfirmProvider>
      </AnimatedToastProvider>
    </ThemeProvider>
  );
}
