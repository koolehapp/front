export { rows } from './pagination.js';
export const isDeckOwner = (deck, user) => Boolean(user?.username && deck?.creator === user.username);
export const canEditGroup = (group) => ['owner', 'admin'].includes(group?.current_role);
export const canDeleteGroup = (group) => group?.current_role === 'owner';
export const canModerate = (content, group) => Boolean(group && String(content?.group) === String(group.id) && group.is_member && canEditGroup(group));
export const contentStatus = (content) => content?.publication_status || (content?.is_approved ? 'published' : 'draft');
export const canEditContent = (content, user, group) => (canModerate(content, group) && contentStatus(content) === 'published') || Boolean(
  user?.username && [content?.creator, content?.created_by].includes(user.username) &&
  (content?.visibility !== 'class' && !content?.group || ['draft', 'rejected'].includes(contentStatus(content))),
);
export const canManageAssignment = (task, user, group) => ((canModerate(task, group) || task?.can_approve) && contentStatus(task) === 'published') || (!task?.publication_status && Boolean(task?.can_approve)) || Boolean(
  user?.username && task?.created_by === user.username && ['draft', 'rejected'].includes(contentStatus(task)),
);
