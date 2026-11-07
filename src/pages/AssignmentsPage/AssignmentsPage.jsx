import { useState, useEffect, useCallback, useRef, useContext } from 'react';
import { useSearchParams } from 'react-router-dom';
import PublicationActions from '../../components/PublicationActions/PublicationActions';
import Pagination from '../../components/Pagination/Pagination';
import { pageNumber } from '../../utils/pagination';
import { errorMessage } from '../../utils/errors';
import { setDashboardCache } from '../../state/dashboardCache';
import { backendApi } from '../../services/backendApi';
import { useToast } from '../../hooks/useToast';
import Button from '../../components/Button/Button';
import Loader from '../../components/Loader/Loader';
import { AuthContext } from '../../contexts/auth-context';
import { canManageAssignment, contentStatus } from '../../utils/access';
import { localDeadline, assignmentPayload } from '../../utils/assignmentForm';
import styles from './AssignmentsPage.module.css';

export default function AssignmentsPage() {
  const { user } = useContext(AuthContext);
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(null);
  const [params, setParams] = useSearchParams();
  const selectedStatus = params.get('publication_status') || 'published';
  const groupFilter = params.get('group') || '';
  const page = pageNumber(params.get('page'));
  const [pageData, setPageData] = useState(null);
  const activeTab = selectedStatus === 'published' ? 'approved' : 'pending';
  const changeStatus = (status) => { const next = new URLSearchParams(params); next.delete('page'); next.set('publication_status', status); setParams(next); };
  const setActiveTab = (tab) => changeStatus(tab === 'approved' ? 'published' : 'pending');
  const { showToast } = useToast();
  const requestVersion = useRef(0);
  const actionLock = useRef(false);
  const tabRefs = useRef({});
  const tabsContainerRef = useRef(null);
  const [indicatorStyle, setIndicatorStyle] = useState({ width: 0, left: 0 });

  // modal state
  const [showModal, setShowModal] = useState(false);
  const [groups, setGroups] = useState([]);
  const [formData, setFormData] = useState({ group: '', title: '', description: '', ends_at: '' });
  const [submitting, setSubmitting] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [error, setError] = useState('');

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
        setGroups((Array.isArray(data) ? data : data?.results || []).filter((group) => group.is_member));
      } catch (err) {
        showToast(`خطا در دریافت گروه‌ها: ${err.message}`, 'error');
      }
    }
    loadGroups();
  }, [showToast]);

  const fetchAssignments = useCallback(async () => {
    const version = ++requestVersion.current;
    setLoading(true); setError('');
    try {
      const data = await backendApi.assignments.list({ page, group: groupFilter, publication_status: selectedStatus });
      if (version !== requestVersion.current) return;
      setPageData(data);
      setAssignments(Array.isArray(data) ? data : data?.results || []);
    } catch (err) {
      if (version === requestVersion.current) { setError(errorMessage(err)); setAssignments([]); }
    } finally {
      if (version === requestVersion.current) setLoading(false);
    }
  }, [page, groupFilter, selectedStatus]);

  useEffect(() => {
    // Start the external API load on mount.
    fetchAssignments();
    return () => { requestVersion.current += 1; };
  }, [fetchAssignments]);

  const handleDelete = async (id) => {
    if (!confirm('آیا از حذف این تکلیف اطمینان دارید؟')) return;
    setActionLoading(id);
    try {
      await backendApi.assignments.destroy(id);
      setDashboardCache(null);
      showToast('تکلیف حذف شد', 'success');
      await fetchAssignments();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setActionLoading(null);
    }
  };

  const openModal = (task = null) => {
    setEditingTask(task);
    setFormData(task ? { group: task.group, title: task.title, description: task.description, ends_at: localDeadline(task.ends_at) } : { group: '', title: '', description: '', ends_at: '' });
    setShowModal(true);
  };

  const closeModal = () => { if (!submitting) setShowModal(false); };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.group || !formData.title.trim()) {
      showToast('لطفاً گروه و عنوان را وارد کنید', 'error');
      return;
    }
    if (actionLock.current) return;
    actionLock.current = true;
    setSubmitting(true);
    try {
      const save = editingTask ? (payload) => backendApi.assignments.partialUpdate(editingTask.id, payload) : backendApi.assignments.create;
      await save(assignmentPayload(formData, editingTask));
      setDashboardCache(null);
      showToast(editingTask ? 'تکلیف ذخیره شد' : 'تکلیف جدید ایجاد شد', 'success');
      setShowModal(false);
      await fetchAssignments();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      actionLock.current = false;
      setSubmitting(false);
    }
  };

  const pending = assignments.filter(a => contentStatus(a) !== 'published');
  const approved = assignments.filter(a => contentStatus(a) === 'published');

  if (loading) return <Loader />;

  return (
    <div className={styles.container}>
      {error && <div role="alert">{error}<Button onClick={fetchAssignments}>تلاش دوباره</Button></div>}
      <div className={styles.header}>
        <h2>کارهای کلاس</h2>
        <Button size="sm" fullWidth={false} variant="primary" disabled={!groups.length} onClick={() => openModal()}>➕ جدید</Button>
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
            پیشنهادها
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
                  <div className={styles.actions}>
                    <PublicationActions content={task} resource="assignments" group={groups.find((item) => item.id === task.group)} onChange={fetchAssignments} />
                    {canManageAssignment(task, user, groups.find((item) => item.id === task.group)) && <>
                      <Button size="sm" variant="outline" onClick={() => openModal(task)} disabled={actionLoading === task.id}>ویرایش</Button>
                      <Button size="sm" variant="danger" onClick={() => handleDelete(task.id)} loading={actionLoading === task.id}>حذف</Button>
                    </>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {activeTab === 'pending' && <label className="filters">وضعیت پیشنهاد<select aria-label="وضعیت پیشنهاد" value={selectedStatus} onChange={(e) => changeStatus(e.target.value)}><option value="draft">پیش‌نویس</option><option value="pending">در انتظار تأیید</option><option value="rejected">ردشده</option></select></label>}
      <Pagination data={pageData} page={page} onChange={(value) => { const next = new URLSearchParams(params); next.set('page', value); setParams(next); }} />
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
                    <PublicationActions content={task} resource="assignments" group={groups.find((item) => item.id === task.group)} onChange={fetchAssignments} />
                    {canManageAssignment(task, user, groups.find((item) => item.id === task.group)) && <>
                      <Button size="sm" variant="outline" onClick={() => openModal(task)} disabled={actionLoading === task.id}>ویرایش</Button>
                      <Button size="sm" variant="danger" onClick={() => handleDelete(task.id)} loading={actionLoading === task.id}>حذف</Button>
                    </>}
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
          <div role="dialog" aria-modal="true" aria-label={editingTask ? 'ویرایش تکلیف' : 'ایجاد تکلیف'} className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <h3>{editingTask ? 'ویرایش تکلیف' : 'ایجاد تکلیف جدید'}</h3>

            <form onSubmit={handleSubmit}>
              <div className={styles.formGroup}>
                <label htmlFor="assignment-group">گروه</label>
                <select id="assignment-group"
                  value={formData.group}
                  disabled={Boolean(editingTask)}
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
                <label htmlFor="assignment-title">عنوان</label>
                <input
                  id="assignment-title" type="text"
                  maxLength={200}
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  required
                />
              </div>
              <div className={styles.formGroup}>
                <label htmlFor="assignment-description">توضیحات</label>
                <textarea id="assignment-description"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows={3}
                />
              </div>
              <div className={styles.formGroup}>
                <label htmlFor="assignment-deadline">مهلت (اختیاری)</label>
                <input
                  id="assignment-deadline" type="datetime-local"
                  value={formData.ends_at}
                  onChange={(e) => setFormData({ ...formData, ends_at: e.target.value })}
                />
              </div>
              <div className={styles.modalActions}>
                <Button type="button" variant="secondary" onClick={closeModal}>انصراف</Button>
                <Button type="submit" variant="primary" loading={submitting}>{editingTask ? 'ذخیره' : 'ایجاد'}</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
