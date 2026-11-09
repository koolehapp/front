import { setDashboardCache } from '../../state/dashboardCache';
import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { backendApi } from '../../services/backendApi';
import { groupService } from '../../services/groupService';
import { useToast } from '../../hooks/useToast';
import Button from '../../components/Button/Button';
import GroupMembersModal from '../../components/GroupMembersModal/GroupMembersModal';
import { canEditGroup, canDeleteGroup } from '../../utils/access';
import styles from './GroupsPage.module.css';

const GROUP_ACCENTS = ['#1aa0de', '#3fa005', '#f6c400', '#ff8c42', '#ff4b4b'];
const rows = (data) => (Array.isArray(data) ? data : data?.results || []);

export default function GroupsPage() {
  const navigate = useNavigate();
  const [groups, setGroups] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(null);
  const [selectedGroup, setSelectedGroup] = useState(null);
  const { showToast } = useToast();
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState({ name: '', description: '', is_public: false });
  const [submitting, setSubmitting] = useState(false);
  const [editingGroup, setEditingGroup] = useState(null);
  const [error, setError] = useState('');

  const fetchGroups = useCallback(async () => {
    setError('');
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
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchInvitations = useCallback(async () => {
    try {
      setInvitations(rows(await backendApi.invitations.list()));
    } catch (err) {
      showToast(err.message, 'error');
    }
  }, [showToast]);

  useEffect(() => {
    // Start the external API load on mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchGroups();
    fetchInvitations();
  }, [fetchGroups, fetchInvitations]);

  const handleToggleMembership = async (group) => {
    setActionLoading(group.id);
    try {
      if (actionLoading) return;
      const endpoint = group.isMember ? 'leave' : 'join';
      await backendApi.groups[endpoint](group.id);
      setDashboardCache(null);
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
      setDashboardCache(null);
      showToast('عضویت در گروه انجام شد', 'success');
      await Promise.all([fetchInvitations(), fetchGroups()]);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setActionLoading(null);
    }
  };

  const openModal = (group = null) => {
    setEditingGroup(group);
    setFormData(group ? { name: group.name, description: group.description, is_public: group.is_public } : { name: '', description: '', is_public: false });
    setShowModal(true);
  };

  const closeModal = () => { if (!submitting) setShowModal(false); };
  const deleteGroup = async (group) => {
    if (!canDeleteGroup(group) || !window.confirm('گروه و اطلاعات وابسته به آن حذف شوند؟')) return;
    setActionLoading(group.id);
    try {
      await backendApi.groups.destroy(group.id);
      setSelectedGroup(null);
      await Promise.all([fetchGroups(), fetchInvitations()]);
      showToast('گروه حذف شد', 'success');
    } catch (err) { showToast(err.message, 'error'); }
    finally { setActionLoading(null); }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!formData.name.trim()) {
      showToast('لطفاً نام گروه را وارد کنید', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const save = editingGroup ? (payload) => backendApi.groups.partialUpdate(editingGroup.id, payload) : backendApi.groups.create;
      await save({
        name: formData.name.trim(),
        description: formData.description.trim(),
        is_public: formData.is_public,
      });
      showToast(editingGroup ? 'گروه ذخیره شد' : 'گروه جدید ایجاد شد', 'success');
      setShowModal(false);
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
          onRefresh={() => Promise.all([openMembers(selectedGroup), fetchGroups()])}
          membershipLoading={actionLoading === selectedGroup.id}
        />
      )}

      {error && <div role="alert">{error}<Button onClick={fetchGroups}>تلاش دوباره</Button></div>}
      <div className={styles.header}>
        <h2>گروه‌های من</h2>
        <Button size="sm" fullWidth={false} variant="primary" onClick={() => openModal()}>➕ گروه جدید</Button>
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
            <div
              key={group.id}
              className={`${styles.card} ${group.isMember ? styles.clickableCard : ''}`}
              onClick={() => group.isMember && navigate(`/groups/${group.id}`)}
              onKeyDown={(event) => {
                if (group.isMember && (event.key === 'Enter' || event.key === ' ')) {
                  event.preventDefault();
                  navigate(`/groups/${group.id}`);
                }
              }}
              role={group.isMember ? 'link' : undefined}
              tabIndex={group.isMember ? 0 : undefined}
              aria-label={group.isMember ? `ورود به گروه ${group.name}` : undefined}
            >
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

              <div className={styles.cardActions} onClick={(event) => event.stopPropagation()}>
                {canEditGroup(group) && <Button size="sm" fullWidth={false} variant="outline" onClick={() => openModal(group)}>ویرایش گروه</Button>}
                {canDeleteGroup(group) && <Button size="sm" fullWidth={false} variant="danger" loading={actionLoading === group.id} onClick={() => deleteGroup(group)}>حذف گروه</Button>}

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
          <div role="dialog" aria-modal="true" aria-label={editingGroup ? 'ویرایش گروه' : 'ایجاد گروه'} className={styles.modalContent} onClick={(event) => event.stopPropagation()}>
            <h3>{editingGroup ? 'ویرایش گروه' : 'ایجاد گروه جدید'}</h3>
            <form onSubmit={handleSubmit}>
              <div className={styles.formGroup}>
                <label htmlFor="group-name">نام گروه</label>
                <input id="group-name" type="text" maxLength={100} value={formData.name} onChange={(event) => setFormData({ ...formData, name: event.target.value })} required />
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
                <Button type="button" variant="secondary" disabled={submitting} onClick={closeModal}>انصراف</Button>
                <Button type="submit" variant="primary" loading={submitting}>{editingGroup ? 'ذخیره' : 'ایجاد'}</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
