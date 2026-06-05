import { useState, useEffect, useCallback, useRef } from 'react';
import { backendApi } from '../../services/backendApi';
import { useToast } from '../../hooks/useToast';
import Button from '../../components/Button/Button';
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

  const updateIndicator = useCallback(() => {
    const activeElement = tabRefs.current[activeTab];
    const container = tabsContainerRef.current;
    if (activeElement && container) {
      // استفاده از offsetLeft برای موقعیت نسبی به والد (در RTL درست کار می‌کند)
      const left = activeElement.offsetLeft;
      const width = activeElement.offsetWidth;
      setIndicatorStyle({ width, left });
    }
  }, [activeTab]);

  // بعد از هر رندر و تغییر تب
  useEffect(() => {
    // یک فریم صبر می‌کنیم تا layout کامل شود
    requestAnimationFrame(() => {
      updateIndicator();
    });
  }, [activeTab, updateIndicator, loading]);

  // نظارت بر تغییر سایز پنجره
  useEffect(() => {
    window.addEventListener('resize', updateIndicator);
    return () => window.removeEventListener('resize', updateIndicator);
  }, [updateIndicator]);

  // بعد از لود شدن دیتا، مجدداً محاسبه کن
  useEffect(() => {
    if (!loading) {
      const timer = setTimeout(updateIndicator, 50);
      return () => clearTimeout(timer);
    }
  }, [loading, updateIndicator]);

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

  const pending = assignments.filter(a => !a.is_approved);
  const approved = assignments.filter(a => a.is_approved);

  if (loading) return <div className={styles.loading}>در حال بارگذاری تکالیف...</div>;

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h2>تکالیف</h2>
        <Button size="sm" fullWidth={false} variant="primary">➕ جدید</Button>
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
              <p>📭 هنوز تکلیفی دریافت نکرده‌ای</p>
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
                    <span>📅 مهلت: {task.ends_at ? new Date(task.ends_at).toLocaleDateString('fa-IR') : 'نامشخص'}</span>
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
                    <span>📅 مهلت: {task.ends_at ? new Date(task.ends_at).toLocaleDateString('fa-IR') : 'نامشخص'}</span>
                  </div>
                  <div className={styles.actions}>
                    <Button size="sm" variant="warning" onClick={() => handleApprove(task.id)} loading={actionLoading === task.id}>
                      ✓ تایید
                    </Button>
                    <Button size="sm" variant="danger" onClick={() => handleDelete(task.id)} loading={actionLoading === task.id}>
                      🗑 حذف
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
