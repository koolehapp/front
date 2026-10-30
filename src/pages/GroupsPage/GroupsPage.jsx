import { useState, useEffect, useCallback } from 'react';
import { backendApi } from '../../services/backendApi';
import { groupService } from '../../services/groupService';
import { useToast } from '../../hooks/useToast';
import Button from '../../components/Button/Button';
import GroupMembersModal from '../../components/GroupMembersModal/GroupMembersModal';
import styles from './GroupsPage.module.css';

const GROUP_ACCENTS = ['#1aa0de', '#3fa005', '#f6c400', '#ff8c42', '#ff4b4b'];

export default function GroupsPage() {
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(null);
  const [selectedGroup, setSelectedGroup] = useState(null);
  const { showToast } = useToast();
  // modal state
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState({ name: '', description: '', is_public: false });
  const [submitting, setSubmitting] = useState(false);

  const fetchGroups = useCallback(async () => {
    try {
      const data = await backendApi.groups.list();
      const normalized = (Array.isArray(data) ? data : data?.results || []).map((g, idx) => ({
        ...g,
        accent: GROUP_ACCENTS[idx % GROUP_ACCENTS.length],
        isMember: g.is_member ?? false,
        members: [],
        membersCount: g.member_count || 0,
        assignmentsCount: null,
      }));
      setGroups(normalized);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => { fetchGroups(); }, [fetchGroups]);

  const handleToggleMembership = async (group) => {
    setActionLoading(group.id);
    try {
      const endpoint = group.isMember ? 'leave' : 'join';
      await backendApi.groups[endpoint](group.id);
      showToast(group.isMember ? 'از گروه خارج شدی' : 'عضویت انجام شد', 'success');
      await fetchGroups();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setActionLoading(null);
    }
  };

  const openMembers = async (group) => {
    try {
      const members = await groupService.getGroupMembers(group.id);
      setSelectedGroup({ ...group, members: Array.isArray(members) ? members : [] });
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const openModal = () => {
    setFormData({ name: '', description: '', is_public: false });
    setShowModal(true);
  };

  const closeModal = () => setShowModal(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name) {
      showToast('لطفاً نام گروه را وارد کنید', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await backendApi.groups.create({
        name: formData.name,
        is_public: formData.is_public,
      });
      showToast('گروه جدید ایجاد شد', 'success');
      if (formData.description.trim()) {
        showToast('ذخیره توضیح گروه در API فعلی پشتیبانی نمی‌شود', 'error');
      }
      closeModal();
      fetchGroups();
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
          membershipLoading={actionLoading === selectedGroup.id}
        />
      )}

      <div className={styles.header}>
        <h2>گروه‌های من</h2>
        <Button size="sm" fullWidth={false} variant="primary" onClick={openModal}>➕ گروه جدید</Button>
      </div>

      {groups.length === 0 ? (
        <div className={styles.empty}>
          <p> هنوز عضو هیچ گروهی نیستی</p>
        </div>
      ) : (
        <div className={styles.grid}>
          {groups.map(group => (
            <div key={group.id} className={styles.card}>
              <div className={styles.cardHeader}>
                <div className={styles.avatar} style={{ backgroundColor: group.accent }}>
                  {group.name?.[0] || 'G'}
                </div>
                <div className={styles.cardInfo}>
                  <h3>{group.name}</h3>
                  <div className={styles.meta}>
                    <span> {group.membersCount} عضو</span>
                    {group.assignmentsCount !== null && <span> {group.assignmentsCount} تکلیف</span>}
                  </div>
                </div>
              </div>

              {group.description && (
                <p className={styles.description}>{group.description}</p>
              )}

              <div className={styles.cardActions}>
                {group.is_public && !group.isMember && <Button
                  size="sm"
                  variant="primary"
                  fullWidth={false}
                  onClick={() => handleToggleMembership(group)}
                  loading={actionLoading === group.id}
                >
                  ✅ عضویت در گروه
                </Button>}
                {group.isMember && <Button
                  size="sm"
                  variant="outline"
                  fullWidth={false}
                  onClick={() => handleToggleMembership(group)}
                  loading={actionLoading === group.id}
                >خروج از گروه</Button>}
                <Button
                  size="sm"
                  variant="outline"
                  fullWidth={false}
                  onClick={() => openMembers(group)}
                >
                   مشاهده اعضا
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <div className={styles.modalOverlay} onClick={closeModal}>
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <h3>ایجاد گروه جدید</h3>
            <form onSubmit={handleSubmit}>
              <div className={styles.formGroup}>
                <label>نام گروه</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                />
              </div>
              <div className={styles.formGroup}>
                <label>توضیحات</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows={3}
                />
                <small>توضیح گروه در API فعلی قابل ذخیره نیست.</small>
              </div>
              <div className={styles.formGroup}>
                <label>
                  <input
                    type="checkbox"
                    checked={formData.is_public}
                    onChange={(e) => setFormData({ ...formData, is_public: e.target.checked })}
                  />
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
