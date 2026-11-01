export const isDeckOwner = (deck, user) => Boolean(user?.username && deck?.creator === user.username);
export const canEditGroup = (group) => ['owner', 'admin'].includes(group?.current_role);
export const canDeleteGroup = (group) => group?.current_role === 'owner';
export const canManageAssignment = (task, user) => Boolean(task?.can_approve || (user?.username && task?.created_by === user.username && !task?.is_approved));
export const rows = (data) => Array.isArray(data) ? data : data?.results || [];
