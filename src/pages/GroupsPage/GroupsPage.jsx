import { useState, useEffect, useCallback } from 'react';
import { backendApi } from '../../services/backendApi';
import { groupService } from '../../services/groupService';
import { useToast } from '../../hooks/useToast';
import Button from '../../components/Button/Button';
import GroupMembersModal from '../../components/GroupMembersModal/GroupMembersModal';
import styles from './GroupsPage.module.css';

const GROUP_ACCENTS = ['#1aa0de', '#3fa005', '#f6c400', '#ff8c42', '#ff4b4b'];
const rows = (data) => (Array.isArray(data) ? data : data?.results || []);

export default function GroupsPage() {
  const [groups, setGroups] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(null);
  const [selectedGroup, setSelectedGroup] = useState(null);
  const { showToast } = useToast();
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState({ name: '', description: '', is_public: false });
  const [submitting, setSubmitting] = useState(false);

  const fetchGroups = useCallback(async () => {
    try {
      const data = await backendApi.groups.list();
      setGroups(rows(data).map((group, index) => ({
        ...group,
        accent: GROUP_ACCENTS[index % GROUP_ACCENTS.length],
        isMember: group.is_member ?? false,
        members: [],
        membersCount: group.member_count || 0,
      })));
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  const fetchInvitations = useCallback(async () => {
    try {
      setInvitations(rows(await backendApi.invitations.list()));
    } catch (err) {
      showToast(err.message, 'error');
    }
  }, [showToast]);

  useEffect(() => {
    fetchGroups();
    fetchInvitations();
  }, [fetchGroups, fetchInvitations]);

  const handleToggleMembership = async (group) => {
    setActionLoading(group.id);
    try {
      const endpoint = group.isMember ? 'leave' : 'join';
      await backendApi.groups[endpoint](group.id);
      showToast(group.isMember ? 'از گروه خارج شدی' : 'عضویت انجام شد', 'success');
      await fetchGroups();
      if (group.isMember) setSelectedGroup(null);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setActionLoading(null);
    }
  };

  const openMembers = async (group) => {
    try {
      const latestGroup = await backendApi.groups.retrieve(group.id);
      const members = await groupService.getGroupMembers(group.id);
      const isManager = ['owner', 'admin'].includes(latestGroup.current_role);
      const invitationsForGroup = isManager
        ? rows(await backendApi.groups.invitations(group.id))
        : [];
      setSelectedGroup({
        ...group,
        ...latestGroup,
        isMember: true,
        accent: group.accent,
        members: rows(members),
        invitations: invitationsForGroup,
      });
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const acceptInvitation = async (invitation) => {
    setActionLoading(invitation.id);
    try {
      await backendApi.invitations.accept(invitation.id);
      showToast('عضویت در گروه انجام شد', 'success');
      await Promise.all([fetchInvitations(), fetchGroups()]);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setActionLoading(null);
    }
  };

  const openModal = () => {
    setFormData({ name: '', description: '', is_public: false });
    setShowModal(true);
  };

  const closeModal = () => setShowModal(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!formData.name.trim()) {
      showToast('لطفاً نام گروه را وارد کنید', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await backendApi.groups.create({
        name: formData.name.trim(),
        description: formData.description.trim(),
        is_public: formData.is_public,
      });
      showToast('گروه جدید ایجاد شد', 'success');
      closeModal();
      await fetchGroups();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className={styles.loading}>در حال بارگذاری گروه‌ها...</div>;

  return (
    <div className={styles.container}>
      {selectedGroup && (
        <GroupMembersModal
          group={selectedGroup}
          onClose={() => setSelectedGroup(null)}
          onToggleMembership={handleToggleMembership}
          onRefresh={() => openMembers(selectedGroup)}
          membershipLoading={actionLoading === selectedGroup.id}
        />
      )}

      <div className={styles.header}>
        <h2>گروه‌های من</h2>
        <Button size="sm" fullWidth={false} variant="primary" onClick={openModal}>➕ گروه جدید</Button>
      </div>

      {invitations.filter((invitation) => invitation.status === 'pending').length > 0 && (
        <section className={styles.invitations}>
          <h3>دعوت‌های دریافتی</h3>
          {invitations.filter((invitation) => invitation.status === 'pending').map((invitation) => (
            <div className={styles.invitation} key={invitation.id}>
              <div>
                <strong>{invitation.group_name}</strong>
                {invitation.group_description && <p>{invitation.group_description}</p>}
                <small>دعوت از @{invitation.invited_by || 'کاربر حذف‌شده'}</small>
              </div>
              <Button
                size="sm"
                fullWidth={false}
                loading={actionLoading === invitation.id}
                onClick={() => acceptInvitation(invitation)}
              >
                پذیرش
              </Button>
            </div>
          ))}
        </section>
      )}

      {groups.length === 0 && !invitations.some((invitation) => invitation.status === 'pending') && (
        <div className={styles.empty}>
          <p>هنوز عضو هیچ گروهی نیستی</p>
        </div>
      )}

      {groups.length > 0 && (
        <div className={styles.grid}>
          {groups.map((group) => (
            <div key={group.id} className={styles.card}>
              <div className={styles.cardHeader}>
                <div className={styles.avatar} style={{ backgroundColor: group.accent }}>
                  {group.name?.[0] || 'G'}
                </div>
                <div className={styles.cardInfo}>
                  <h3>{group.name}</h3>
                  <div className={styles.meta}>
                    <span>{group.membersCount} عضو</span>
                    <span>{group.is_public ? 'عمومی' : 'خصوصی'}</span>
                    {group.current_role && <span>{group.current_role === 'owner' ? 'مالک' : group.current_role === 'admin' ? 'مدیر' : 'عضو'}</span>}
                  </div>
                </div>
              </div>

              {group.description && <p className={styles.description}>{group.description}</p>}

              <div className={styles.cardActions}>
                {group.is_public && !group.isMember && (
                  <Button size="sm" variant="primary" fullWidth={false} onClick={() => handleToggleMembership(group)} loading={actionLoading === group.id}>
                    ✅ عضویت در گروه
                  </Button>
                )}
                {group.isMember && group.current_role !== 'owner' && (
                  <Button size="sm" variant="outline" fullWidth={false} onClick={() => handleToggleMembership(group)} loading={actionLoading === group.id}>
                    خروج از گروه
                  </Button>
                )}
                {group.isMember && (
                  <Button size="sm" variant="outline" fullWidth={false} onClick={() => openMembers(group)}>
                    مشاهده اعضا
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <div className={styles.modalOverlay} onClick={closeModal}>
          <div className={styles.modalContent} onClick={(event) => event.stopPropagation()}>
            <h3>ایجاد گروه جدید</h3>
            <form onSubmit={handleSubmit}>
              <div className={styles.formGroup}>
                <label htmlFor="group-name">نام گروه</label>
                <input id="group-name" type="text" value={formData.name} onChange={(event) => setFormData({ ...formData, name: event.target.value })} required />
              </div>
              <div className={styles.formGroup}>
                <label htmlFor="group-description">توضیحات</label>
                <textarea id="group-description" value={formData.description} onChange={(event) => setFormData({ ...formData, description: event.target.value })} rows={3} maxLength={5000} />
              </div>
              <div className={styles.formGroup}>
                <label>
                  <input type="checkbox" checked={formData.is_public} onChange={(event) => setFormData({ ...formData, is_public: event.target.checked })} />
                  عمومی
                </label>
              </div>
              <div className={styles.modalActions}>
                <Button type="button" variant="secondary" onClick={closeModal}>انصراف</Button>
                <Button type="submit" variant="primary" loading={submitting}>ایجاد</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
