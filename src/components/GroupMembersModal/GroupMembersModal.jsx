import styles from './GroupMembersModal.module.css';
import Button from "../Button/Button";

export default function GroupMembersModal({
  group,
  onClose,
  onToggleMembership,
  membershipLoading = false,
}) {
  if (!group) return null;

  return (
    <div className={styles.modalOverlay} onClick={onClose}>
      <div className={styles.modalContent} onClick={e => e.stopPropagation()}>
        <div className={styles.modalHeader}>
          <div className={styles.modalTitleWrap}>
            <h3>{group.name}</h3>
            <span className={styles.groupMemberCount}>
              اعضا: {group.members?.length || 0}
            </span>
          </div>
          <button className={styles.closeBtn} onClick={onClose}>✕</button>
        </div>

        <div className={styles.memberList}>
          {group.members?.map((member, index) => (
            <div key={member.id || index} className={styles.memberItem}>
              <div
                className={styles.memberAvatar}
                style={{ backgroundColor: group.accent }}
                >
                {(member.name || 'عضو').charAt(0)}

              </div>
              <div className={styles.memberInfo}>
                <span className={styles.memberName}>{member.name}</span>
                {member.username && (
                  <span dir='ltr' className={styles.memberUsername}>@{member.username}</span>
                )}
                {member.role && member.role !== 'member' && (
                  <span className={styles.memberRole}>{member.role === 'owner' ? 'مالک' : 'مدیر'}</span>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className={styles.modalFooter}>
          {group.isMember && (
            <Button
              variant="danger"
              size="sm"
              onClick={() => onToggleMembership?.(group)}
              disabled={membershipLoading}
              loading={membershipLoading}
              loadingType="button"
              className={styles.leaveGroupBtn}
            >
              {membershipLoading ? "در حال انجام..." : "خروج از گروه"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
