import { useState, useEffect, useMemo } from 'react';
import { api } from '../api';
import { TAB_DEFINITIONS } from '../config/tabs';
import { AuthUser } from '../utils/authUtils';

export function useUserRolePermissions(currentUser: AuthUser | null) {
  const [rolePermissions, setRolePermissions] = useState<any[]>([]);

  useEffect(() => {
    if (!currentUser) return;
    const isAdm = currentUser.role === 'admin' || (currentUser.rawRole || '').toLowerCase() === 'quản trị viên';
    if (isAdm) return;

    api.getRolePermissions()
      .then((data) => {
        if (Array.isArray(data)) setRolePermissions(data);
      })
      .catch(() => {});
  }, [currentUser]);

  const isAdmin = currentUser?.role === 'admin' || (currentUser?.rawRole || '').toLowerCase() === 'quản trị viên';
  const isStudent = currentUser?.role === 'student';
  const userRoleKey = (currentUser?.rawRole || currentUser?.role || '').toLowerCase();

  const allowedTabIds = useMemo(() => {
    if (!currentUser) return [];
    if (isAdmin) return TAB_DEFINITIONS.map((t) => t.id);
    if (isStudent) return ['assignments', 'results'];

    const matched = rolePermissions.filter((p) => (p.role || '').toLowerCase() === userRoleKey);
    if (matched.length > 0) {
      const allowed = matched
        .filter((p) => p.can_access === 1)
        .map((p) => p.tab_id)
        .filter((id) => id !== 'results' && id !== 'ui-showcase');
      if ((userRoleKey === 'quản lý' || currentUser.role === 'manager') && !allowed.includes('schedule')) {
        allowed.push('schedule');
      }
      return allowed;
    }

    if (currentUser.role === 'manager' || userRoleKey === 'quản lý') {
      return TAB_DEFINITIONS.map((t) => t.id).filter(
        (id) => !['settings', 'ui-showcase', 'results', 'courses'].includes(id)
      );
    }
    if (currentUser.role === 'assistant') {
      return ['dashboard', 'students', 'classes', 'schedule', 'assignments', 'file-manager', 'reports'];
    }

    const restricted = ['users-roles', 'settings', 'ui-showcase', 'results', 'courses'];
    return TAB_DEFINITIONS.map((t) => t.id).filter((id) => !restricted.includes(id));
  }, [currentUser, isAdmin, isStudent, userRoleKey, rolePermissions]);

  return { isAdmin, isStudent, allowedTabIds };
}
