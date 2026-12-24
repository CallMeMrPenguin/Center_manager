import React, { useState } from 'react';
import { VercelTabs } from '../../components/VercelTabs';
import { PageHeader } from '../../components/layout';
import { useUsersData } from './hooks/useUsersData';
import { UsersTab } from './tabs/UsersTab';
import { PermissionsTab } from './tabs/PermissionsTab';
import { UserModal } from './components/UserModal';
import { AddRoleModal } from './components/AddRoleModal';
import { AppUser } from './types';

export const UsersRolesPage: React.FC<{ isActive?: boolean }> = ({ isActive = true }) => {
  const {
    users,
    permissions,
    loading,
    savingPermissions,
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
    handleSavePermissions,
  } = useUsersData(isActive);

  const [isAddRoleModalOpen, setIsAddRoleModalOpen] = useState(false);
  const [newlyCreatedRole, setNewlyCreatedRole] = useState<string | null>(null);

  const handleOpenCreateModal = () => {
    setEditingUser(null);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (user: AppUser) => {
    setEditingUser(user);
    setIsModalOpen(true);
  };

  const handleRoleCreated = async (newRole: string) => {
    await loadRoles();
    await loadPermissions();
    setNewlyCreatedRole(newRole);
  };

  return (
    <div className="h-full w-full overflow-y-auto p-4 sm:p-6 space-y-5 bg-[#f1f5f9] text-slate-900 select-none font-sans scrollbar-thin">
      <PageHeader title="Quyền & Vai Trò" />

      <VercelTabs<'users' | 'permissions'>
        value={activeTab}
        onChange={setActiveTab}
        tabs={[
          { value: 'users', label: 'Tài Khoản Người Dùng', badge: users.length },
          { value: 'permissions', label: 'Phân Quyền Vai Trò', badge: availableRoles.length },
        ]}
        size="md"
        className="w-full"
      />

      {/* 2. Sub-views */}
      <div className="space-y-4">
        {activeTab === 'users' ? (
          <UsersTab
            users={users}
            loading={loading}
            onEditUser={handleOpenEditModal}
            onOpenCreateModal={handleOpenCreateModal}
          />
        ) : (
          <PermissionsTab
            permissions={permissions}
            availableRoles={availableRoles}
            saving={savingPermissions}
            onSave={handleSavePermissions}
            onRolesChanged={() => {
              loadRoles();
              loadPermissions();
            }}
            onOpenAddRoleModal={() => setIsAddRoleModalOpen(true)}
            newlyCreatedRole={newlyCreatedRole}
            onClearNewlyCreatedRole={() => setNewlyCreatedRole(null)}
          />
        )}
      </div>

      {/* 3. Create / Edit User Modal */}
      <UserModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        user={editingUser}
        availableRoles={availableRoles}
        onSuccess={loadUsers}
      />

      {/* 4. Add Role & Assign Permissions Modal */}
      <AddRoleModal
        isOpen={isAddRoleModalOpen}
        onClose={() => setIsAddRoleModalOpen(false)}
        existingRoles={availableRoles}
        onSuccess={handleRoleCreated}
      />
    </div>
  );
};

export default UsersRolesPage;
