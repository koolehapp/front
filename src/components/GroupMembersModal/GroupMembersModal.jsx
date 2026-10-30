import { useContext, useState } from 'react';
import styles from './GroupMembersModal.module.css';
import Button from '../Button/Button';
import { AuthContext } from '../../contexts/AuthContext';
import { useToast } from '../../hooks/useToast';
import { backendApi } from '../../services/backendApi';

export default function GroupMembersModal({
  group,
  onClose,
  onToggleMembership,
  onRefresh,
  membershipLoading = false,
}) {
  const { user } = useContext(AuthContext);
  const { showToast } = useToast();
  const [inviteUsername, setInviteUsername] = useState('');
  const [expiryDays, setExpiryDays] = useState(7);
  const [working, setWorking] = useState(null);
  if (!group) return null;

  const managerRole = group.current_role;
  const isOwner = managerRole === 'owner';
  const isManager = isOwner || managerRole === 'admin';

  const runMemberAction = async (key, action, successMessage) => {
    setWorking(key);
    try {
      await action();
      showToast(successMessage, 'success');
      await onRefresh?.();
      return true;
    } catch (error) {
      showToast(error.message, 'error');
      return false;
    } finally {
      setWorking(null);
    }
  };

  const invite = async (event) => {
    event.preventDefault();
    if (!inviteUsername.trim()) return;
    const succeeded = await runMemberAction(
      'invite',
      () => backendApi.groups.createInvitation(group.id, {
        username: inviteUsername.trim(),
        expires_in_days: Number(expiryDays),
      }),
      'دعوت ارسال شد',
    );
    if (succeeded) setInviteUsername('');
  };

  const changeRole = (member, role) => runMemberAction(
    member.id,
    () => backendApi.groups.manageMember(group.id, member.id, { role }),
    'نقش عضو تغییر کرد',
  );

  const removeMember = (member) => runMemberAction(
    member.id,
    () => backendApi.groups.removeMember(group.id, member.id),
    'عضو از گروه حذف شد',
  );

  const revokeInvitation = (invitation) => runMemberAction(
    invitation.id,
    () => backendApi.invitations.revoke(invitation.id),
    'دعوت لغو شد',
  );

  return (
    <div className={styles.modalOverlay} onClick={onClose}>
      <div className={styles.modalContent} onClick={(event) => event.stopPropagation()}>
        <div className={styles.modalHeader}>
          <div className={styles.modalTitleWrap}>
            <div>
              <h3>{group.name}</h3>
              <span className={styles.groupMemberCount}>اعضا: {group.members?.length || 0}</span>
            </div>
          </div>
          <button className={styles.closeBtn} onClick={onClose} aria-label="بستن">✕</button>
        </div>

        <div className={styles.memberList}>
          {group.members?.map((member) => {
            const self = member.username === user?.username;
            const manageable = !self && member.role !== 'owner'
              && (isOwner || (managerRole === 'admin' && member.role === 'member'));
            return (
              <div key={member.id} className={styles.memberItem}>
                <div className={styles.memberAvatar} style={{ backgroundColor: group.accent }}>
                  {(member.name || member.username || 'ع').charAt(0)}
                </div>
                <div className={styles.memberInfo}>
                  <span className={styles.memberName}>{member.name || member.username}</span>
                  {member.username && <span dir="ltr" className={styles.memberUsername}>@{member.username}</span>}
                  {member.role && member.role !== 'member' && (
                    <span className={styles.memberRole}>{member.role === 'owner' ? 'مالک' : 'مدیر'}</span>
                  )}
                </div>
                {manageable && (
                  <div className={styles.memberActions}>
                    {isOwner && (
                      <select
                        aria-label={'نقش ' + member.username}
                        value={member.role}
                        disabled={working === member.id}
                        onChange={(event) => changeRole(member, event.target.value)}
                      >
                        <option value="member">عضو</option>
                        <option value="admin">مدیر</option>
                      </select>
                    )}
                    <button type="button" onClick={() => removeMember(member)} disabled={working === member.id}>
                      حذف
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {isManager && !group.is_public && (
          <section className={styles.invitationSection}>
            <h4>دعوت به گروه خصوصی</h4>
            <form onSubmit={invite} className={styles.inviteForm}>
              <input
                value={inviteUsername}
                onChange={(event) => setInviteUsername(event.target.value)}
                placeholder="نام کاربری"
                aria-label="نام کاربری برای دعوت"
                maxLength={150}
                required
              />
              <select value={expiryDays} onChange={(event) => setExpiryDays(event.target.value)} aria-label="مدت اعتبار دعوت">
                <option value={1}>۱ روز</option>
                <option value={7}>۷ روز</option>
                <option value={14}>۱۴ روز</option>
                <option value={30}>۳۰ روز</option>
              </select>
              <Button size="sm" fullWidth={false} loading={working === 'invite'}>ارسال دعوت</Button>
            </form>
          </section>
        )}

        {isManager && group.invitations?.length > 0 && (
          <section className={styles.invitationSection}>
            <h4>دعوت‌های گروه</h4>
            {group.invitations.map((invitation) => (
              <div className={styles.invitationRow} key={invitation.id}>
                <span dir="ltr">@{invitation.recipient}</span>
                <span>{invitation.status === 'pending' ? 'در انتظار' : invitation.status === 'accepted' ? 'پذیرفته‌شده' : invitation.status === 'expired' ? 'منقضی' : 'لغوشده'}</span>
                {invitation.status === 'pending' && (
                  <button type="button" onClick={() => revokeInvitation(invitation)} disabled={working === invitation.id}>لغو</button>
                )}
              </div>
            ))}
          </section>
        )}

        {isManager && group.is_public && (
          <p className={styles.invitationHint}>برای گروه عمومی، کاربران از گزینهٔ عضویت استفاده می‌کنند.</p>
        )}

        {group.isMember && group.current_role !== 'owner' && (
          <div className={styles.modalFooter}>
            <Button
              variant="danger"
              size="sm"
              onClick={() => onToggleMembership?.(group)}
              disabled={membershipLoading}
              loading={membershipLoading}
              className={styles.leaveGroupBtn}
            >
              خروج از گروه
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
