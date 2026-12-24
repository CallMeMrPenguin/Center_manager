import { useState, useEffect, useCallback, useRef } from 'react';
import { api } from '../../../api';
import { showToast } from '../../../components/Toast';
import { AppUser, RolePermission } from '../types';
import { getUrlParam, setUrlParams, useUrlSync } from '../../../utils/navigation';
import { dataCache } from '../../../utils/dataCache';

export const ROLES = ['Quản trị viên', 'Giáo viên', 'Trợ giảng', 'Học sinh', 'Kế toán'];

const dedupeRoleNames = (list: any[]): string[] => {
  const seen = new Set<string>();
  const out: string[] = [];
  list.forEach((r) => {
    const name = String(r?.role_name || '').trim();
    const key = name.toLowerCase();
    if (name && !seen.has(key)) {
      seen.add(key);
      out.push(name);
    }
  });
  return out;
};

export function useUsersData(isActive = true) {
  const cachedUsers = dataCache.get<AppUser[]>('/api/users')?.data;
  const cachedPerms = dataCache.get<RolePermission[]>('/api/roles/permissions')?.data;
  const cachedRoles = dataCache.get<any[]>('/api/roles')?.data;

  const [users, setUsers] = useState<AppUser[]>(() => cachedUsers || []);
  const usersCountRef = useRef<number>((cachedUsers || []).length);
  const reqIdRef = useRef(0);
  const [permissions, setPermissions] = useState<RolePermission[]>(() => cachedPerms || []);
  const [availableRoles, setAvailableRoles] = useState<string[]>(() =>
    Array.isArray(cachedRoles) && cachedRoles.length > 0 ? dedupeRoleNames(cachedRoles) : ROLES
  );
  const [loading, setLoading] = useState<boolean>(() => !cachedUsers);
  const [savingPermissions, setSavingPermissions] = useState<boolean>(false);
  const [syncingStudents, setSyncingStudents] = useState<boolean>(false);

  // Active view: 'users' | 'permissions'
  const [activeTab, setActiveTabState] = useState<'users' | 'permissions'>(() => {
    const tab = getUrlParam('tab');
    if (tab === 'permissions') return 'permissions';
    return 'users';
  });

  const setActiveTab = useCallback((tab: 'users' | 'permissions') => {
    setActiveTabState(tab);
    setUrlParams({ tab }, { expectedTab: 'users-roles' });
  }, []);

  useUrlSync(() => {
    const tab = getUrlParam('tab');
    if (tab === 'permissions' || tab === 'users') {
      setActiveTabState(tab);
    }
  }, 'users-roles');

  // User modal state
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingUser, setEditingUser] = useState<AppUser | null>(null);

  // 1. Fetch users
  const loadUsers = useCallback(async (silent = false) => {
    const reqId = ++reqIdRef.current;
    try {
      if (!silent && usersCountRef.current === 0) setLoading(true);
      const data = await api.getUsers();
      if (reqId !== reqIdRef.current) return;
      const list = Array.isArray(data) ? data : [];
      usersCountRef.current = list.length;
      setUsers(list);
    } catch (err) {
      console.error('Failed to load users:', err);
      if (!silent) showToast('Không thể tải danh sách tài khoản', 'error');
    } finally {
      if (reqId === reqIdRef.current) {
        setLoading(false);
      }
    }
  }, []);

  // 2. Fetch role permissions
  const loadPermissions = useCallback(async () => {
    try {
      const data = await api.getRolePermissions();
      setPermissions(data || []);
    } catch (err) {
      console.error('Failed to load permissions:', err);
    }
  }, []);

  // 3. Fetch roles
  const loadRoles = useCallback(async () => {
    try {
      const data = await api.getRoles();
      if (Array.isArray(data) && data.length > 0) {
        setAvailableRoles(dedupeRoleNames(data));
      }
    } catch (err) {
      console.error('Failed to load roles:', err);
    }
  }, []);

  useEffect(() => {
    const hasCache = Boolean(dataCache.get('/api/users')?.data);
    Promise.allSettled([loadUsers(hasCache), loadPermissions(), loadRoles()]);
  }, [loadUsers, loadPermissions, loadRoles]);

  // Recover automatically when returning to this tab if data was empty after a hiccup
  useEffect(() => {
    if (isActive && usersCountRef.current === 0) {
      Promise.allSettled([loadUsers(true), loadPermissions(), loadRoles()]);
    }
  }, [isActive, loadUsers, loadPermissions, loadRoles]);

  // Sync accounts for all students
  const handleSyncStudents = async () => {
    try {
      setSyncingStudents(true);
      const res = await api.syncStudentAccounts();
      showToast(`Đã đồng bộ tài khoản cho ${res.total_students || 0} học sinh!`, 'success');
      loadUsers(true);
    } catch (err) {
      console.error('Failed to sync student accounts:', err);
      showToast('Lỗi khi đồng bộ tài khoản học sinh: ' + err, 'error');
    } finally {
      setSyncingStudents(false);
    }
  };

  // Sync accounts for all teachers & staff
  const handleSyncStaff = async () => {
    try {
      const res = await api.syncStaffAccounts();
      showToast(`Đã đồng bộ tài khoản cho ${res.total_teachers || 0} nhân sự!`, 'success');
      loadUsers(true);
    } catch (err) {
      console.error('Failed to sync staff accounts:', err);
      showToast('Lỗi khi đồng bộ tài khoản nhân sự: ' + err, 'error');
    }
  };

  // Save role permissions batch
  const handleSavePermissions = async (updatedList: RolePermission[]) => {
    try {
      setSavingPermissions(true);
      await api.saveRolePermissions(updatedList);
      showToast('Đã lưu bảng phân quyền vai trò thành công!', 'success');
      loadPermissions();
    } catch (err) {
      console.error('Failed to save permissions:', err);
      showToast('Lỗi khi lưu bảng phân quyền: ' + err, 'error');
    } finally {
      setSavingPermissions(false);
    }
  };

  return {
    users,
    permissions,
    loading,
    savingPermissions,
    syncingStudents,
    activeTab,
    setActiveTab,
    isModalOpen,
    setIsModalOpen,
    editingUser,
    setEditingUser,
    loadUsers,
    loadPermissions,
    availableRoles,
    loadRoles,
    handleSyncStudents,
    handleSyncStaff,
    handleSavePermissions,
  };
}

