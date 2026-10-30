import { useState, useEffect, useCallback, useRef } from 'react';
import { backendApi } from '../../services/backendApi';
import { useToast } from '../../hooks/useToast';
import Button from '../../components/Button/Button';
import Loader from '../../components/Loader/Loader';
import styles from './AssignmentsPage.module.css';

export default function AssignmentsPage() {
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(null);
  const [activeTab, setActiveTab] = useState('approved');
  const { showToast } = useToast();
  const tabRefs = useRef({});
  const tabsContainerRef = useRef(null);
  const [indicatorStyle, setIndicatorStyle] = useState({ width: 0, left: 0 });

  // modal state
  const [showModal, setShowModal] = useState(false);
  const [groups, setGroups] = useState([]);
  const [formData, setFormData] = useState({ group: '', title: '', description: '', ends_at: '' });
  const [submitting, setSubmitting] = useState(false);

  const updateIndicator = useCallback(() => {
    const activeElement = tabRefs.current[activeTab];
    const container = tabsContainerRef.current;
    if (activeElement && container) {
      const left = activeElement.offsetLeft;
      const width = activeElement.offsetWidth;
      setIndicatorStyle({ width, left });
    }
  }, [activeTab]);

  useEffect(() => {
    requestAnimationFrame(() => {
      updateIndicator();
    });
  }, [activeTab, updateIndicator, loading]);

  useEffect(() => {
    window.addEventListener('resize', updateIndicator);
    return () => window.removeEventListener('resize', updateIndicator);
  }, [updateIndicator]);

  useEffect(() => {
    if (!loading) {
      const timer = setTimeout(updateIndicator, 50);
      return () => clearTimeout(timer);
    }
  }, [loading, updateIndicator]);

  // fetch groups for dropdown
  useEffect(() => {
    async function loadGroups() {
      try {
        const data = await backendApi.groups.list();
        setGroups(Array.isArray(data) ? data : data?.results || []);
      } catch (err) {
        showToast('خطا در دریافت گروه‌ها', 'error');
      }
    }
    loadGroups();
  }, [showToast]);

  const fetchAssignments = useCallback(async () => {
    try {
      const data = await backendApi.assignments.list();
      setAssignments(Array.isArray(data) ? data : data?.results || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchAssignments();
  }, [fetchAssignments]);

  const handleApprove = async (id) => {
    setActionLoading(id);
    try {
      await backendApi.assignments.approve(id);
      showToast('تکلیف تایید شد', 'success');
      fetchAssignments();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setActionLoading(null);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('آیا از حذف این تکلیف اطمینان دارید؟')) return;
    setActionLoading(id);
    try {
      await backendApi.assignments.destroy(id);
      showToast('تکلیف حذف شد', 'success');
      fetchAssignments();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setActionLoading(null);
    }
  };

  const openModal = () => {
    setFormData({ group: '', title: '', description: '', ends_at: '' });
    setShowModal(true);
  };

  const closeModal = () => setShowModal(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.group || !formData.title) {
      showToast('لطفاً گروه و عنوان را وارد کنید', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await backendApi.assignments.create({
        group: formData.group,
        title: formData.title,
        description: formData.description || '',
        ends_at: formData.ends_at || null,
      });
      showToast('تکلیف جدید ایجاد شد', 'success');
      closeModal();
      fetchAssignments();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const pending = assignments.filter(a => !a.is_approved);
  const approved = assignments.filter(a => a.is_approved);

  if (loading) return <Loader />;

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h2>تکالیف</h2>
        <Button size="sm" fullWidth={false} variant="primary" onClick={openModal}>➕ جدید</Button>
      </div>

      <div className={styles.tabsWrapper}>
        <div className={styles.tabs} ref={tabsContainerRef}>
          <button
            ref={el => tabRefs.current.approved = el}
            className={`${styles.tab} ${activeTab === 'approved' ? styles.activeTab : ''}`}
            onClick={() => setActiveTab('approved')}
          >
            تکالیف من
          </button>
          <button
            ref={el => tabRefs.current.pending = el}
            className={`${styles.tab} ${activeTab === 'pending' ? styles.activeTab : ''}`}
            onClick={() => setActiveTab('pending')}
          >
            نیاز به تایید
            {pending.length > 0 && <span className={styles.badge}>{pending.length}</span>}
          </button>
          <div
            className={styles.indicator}
            style={{
              width: indicatorStyle.width,
              left: indicatorStyle.left,
            }}
          />
        </div>
      </div>

      {activeTab === 'approved' && (
        <>
          {approved.length === 0 ? (
            <div className={styles.empty}>
              <p> هنوز تکلیفی دریافت نکرده‌ای</p>
              <p className={styles.emptySub}>تکالیف تایید شده در اینجا نمایش داده می‌شوند</p>
            </div>
          ) : (
            <div className={styles.list}>
              {approved.map(task => (
                <div key={task.id} className={styles.card}>
                  <div className={styles.cardHeader}>
                    <h3>{task.title}</h3>
                    <span className={styles.approvedLabel}>✓ تایید شده</span>
                  </div>
                  {task.description && <p className={styles.description}>{task.description}</p>}
                  <div className={styles.meta}>
                    <span> مهلت: {task.ends_at ? new Date(task.ends_at).toLocaleDateString('fa-IR') : 'نامشخص'}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {activeTab === 'pending' && (
        <>
          {pending.length === 0 ? (
            <div className={styles.empty}>
              <p>✅ همه تکالیف تایید شده‌اند</p>
              <p className={styles.emptySub}>هیچ تکلیف در انتظار تاییدی وجود ندارد</p>
            </div>
          ) : (
            <div className={styles.list}>
              {pending.map(task => (
                <div key={task.id} className={styles.card}>
                  <div className={styles.cardHeader}>
                    <h3>{task.title}</h3>
                    <span className={styles.pendingLabel}>در انتظار تایید</span>
                  </div>
                  {task.description && <p className={styles.description}>{task.description}</p>}
                  <div className={styles.meta}>
                    <span> مهلت: {task.ends_at ? new Date(task.ends_at).toLocaleDateString('fa-IR') : 'نامشخص'}</span>
                  </div>
                  <div className={styles.actions}>
                    <Button size="sm" variant="warning" onClick={() => handleApprove(task.id)} loading={actionLoading === task.id}>
                      ✓ تایید
                    </Button>
                    <Button size="sm" variant="danger" onClick={() => handleDelete(task.id)} loading={actionLoading === task.id}>
                       حذف
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* Modal */}
      {showModal && (
        <div className={styles.modalOverlay} onClick={closeModal}>
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <h3>ایجاد تکلیف جدید</h3>
            <form onSubmit={handleSubmit}>
              <div className={styles.formGroup}>
                <label>گروه</label>
                <select
                  value={formData.group}
                  onChange={(e) => setFormData({ ...formData, group: e.target.value })}
                  required
                >
                  <option value="">انتخاب گروه</option>
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>{g.name}</option>
                  ))}
                </select>
              </div>
              <div className={styles.formGroup}>
                <label>عنوان</label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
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
              </div>
              <div className={styles.formGroup}>
                <label>مهلت (اختیاری)</label>
                <input
                  type="datetime-local"
                  value={formData.ends_at}
                  onChange={(e) => setFormData({ ...formData, ends_at: e.target.value })}
                />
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
