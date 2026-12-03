export const isDeveloper = (role: string) => role === 'DEVELOPER';
export const isSuperAdmin = (role: string) => role === 'SUPER_ADMIN';
export const canManageSystemOwnership = (role: string) =>
  isDeveloper(role) || isSuperAdmin(role);
export const canManageUsers = (role: string) =>
  canManageSystemOwnership(role) || role === 'ADMIN';
export const isSrcAdministrator = (role: string) =>
  canManageUsers(role) || role === 'SRC_MEMBER';
export const getRoleDisplayName = (role: string) => {
  if (role === 'DEVELOPER') return 'Developer';
  if (role === 'SUPER_ADMIN') return 'Super Admin';
  if (role === 'ADMIN') return 'SRC President / Admin';
  if (role === 'DEANEARY') return 'Deanery';
  return role.replace(/_/g, ' ');
};

export const canEditUsers = canManageUsers;
export const canCreateUsers = (role: string) =>
  canManageUsers(role) || role === 'SRC_MEMBER' || role === 'CLASS_REP';

export const canAssignDepartments = (role: string) =>
  canManageUsers(role) || role === 'SRC_MEMBER';
