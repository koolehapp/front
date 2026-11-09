import { useState, useEffect, useCallback, useRef, useContext } from 'react';
import { useSearchParams } from 'react-router-dom';
import PublicationActions from '../../components/PublicationActions/PublicationActions';
import Pagination from '../../components/Pagination/Pagination';
import { allPages, pageNumber, pageSize, rows } from '../../utils/pagination';
import { errorMessage, publicationLabel } from '../../utils/errors';
import { backendApi } from '../../services/backendApi';
import { useRemote } from '../../hooks/useRemote';
import Button from '../../components/Button/Button';
import Loader from '../../components/Loader/Loader';
import { AuthContext } from '../../contexts/auth-context';
import { canManageAssignment, canModerate, contentStatus } from '../../utils/access';
import { assignmentDeadline, assignmentKinds, personalStatusLabels } from '../../utils/assignmentForm';
import { assignmentsChanged } from '../../state/assignments';
import AssignmentEditor from './AssignmentEditor';
import styles from './AssignmentsPage.module.css';

export default function AssignmentsPage({ fixedGroup, onAccessLost }) {
  const [params] = useSearchParams();
  const { user } = useContext(AuthContext);
  // Query/account changes dispose pending UI work and any open editor.
  return <AssignmentsWorkspace key={`${user?.username || ''}:${fixedGroup?.id || ''}:${params.toString()}`}
    fixedGroup={fixedGroup} user={user} onAccessLost={onAccessLost} />;
}

function AssignmentsWorkspace({ fixedGroup, user, onAccessLost }) {
  const [params, setParams] = useSearchParams();
  const groupFilter = fixedGroup ? String(fixedGroup.id) : params.get('group') || '';
  const subjectFilter = params.get('subject') || '';
  const kindFilter = Object.hasOwn(assignmentKinds, params.get('kind')) ? params.get('kind') : '';
  const publication = ['published', 'pending', 'draft', 'rejected'].includes(params.get('publication_status')) ? params.get('publication_status') : 'published';
  const personalFilter = publication === 'published' && Object.hasOwn(personalStatusLabels, params.get('status')) ? params.get('status') : '';
  const page = pageNumber(params.get('page'));
  const size = pageSize(params.get('page_size'));
  const [pageData, setPageData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionLoading, setActionLoading] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [notice, setNotice] = useState('');
  const [editor, setEditor] = useState(null);
  const actionLock = useRef(false);
  const requestVersion = useRef(0);
  const alive = useRef(true);
  const loadGroups = useCallback(() => fixedGroup ? Promise.resolve([fixedGroup]) : allPages(backendApi.groups.list), [fixedGroup]);
  const { data: groupData, loading: groupsLoading, error: groupsError, refresh: retryGroups } = useRemote(loadGroups);
  const groups = (groupData || []).filter((group) => group.is_member);
  const loadSubjects = useCallback(() => allPages(backendApi.subjects.list, groupFilter ? { group: groupFilter } : {}), [groupFilter]);
  const { data: subjects, loading: subjectsLoading, error: subjectsError, refresh: retrySubjects } = useRemote(loadSubjects);
  const busy = Boolean(actionLoading);

  const changeFilters = (changes) => {
    const next = new URLSearchParams(params);
    next.delete('page');
    if (Object.hasOwn(changes, 'group')) next.delete('subject');
    if (changes.publication_status && changes.publication_status !== 'published') next.delete('status');
    Object.entries(changes).forEach(([name, value]) => { if (value) next.set(name, value); else next.delete(name); });
    if (next.toString() === params.toString()) return false;
    setParams(next);
    return true;
  };
  const fetchAssignments = useCallback(async () => {
    if (!alive.current) return;
    const version = ++requestVersion.current;
    setLoading(true); setError(null);
    try {
      const data = await backendApi.assignments.list({ page, page_size: size, group: groupFilter, subject: subjectFilter,
        kind: kindFilter, publication_status: publication, status: personalFilter });
      if (!alive.current || version !== requestVersion.current) return;
      setPageData(data);
      if (!rows(data).length && page > 1 && !Array.isArray(data)) {
        const next = new URLSearchParams(params);
        next.set('page', String(Math.max(1, Math.ceil(data.count / size))));
        setParams(next, { replace: true });
      }
    } catch (failure) {
      if (!alive.current || version !== requestVersion.current) return;
      if (page > 1 && failure.status === 404 && /invalid page/i.test(failure.message || '')) {
        const next = new URLSearchParams(params); next.delete('page'); setParams(next, { replace: true }); return;
      }
      setError(failure); setPageData(null);
      if (fixedGroup && [403, 404].includes(failure.status) && !/invalid page/i.test(failure.message || '')) onAccessLost?.();
    } finally {
      if (alive.current && version === requestVersion.current) setLoading(false);
    }
  }, [page, size, groupFilter, subjectFilter, kindFilter, publication, personalFilter, params, setParams, fixedGroup, onAccessLost]);

  useEffect(() => {
    alive.current = true;
    let active = true;
    Promise.resolve().then(() => { if (active) fetchAssignments(); });
    return () => { active = false; alive.current = false; requestVersion.current += 1; };
  }, [fetchAssignments]);

  const handleAccessLost = (failure) => {
    setEditor(null); setPageData(null); setError(failure || { status: 403 }); retryGroups(); onAccessLost?.();
  };
  const perform = async (task, action) => {
    const group = groups.find((item) => String(item.id) === String(task.group));
    if (actionLock.current || !group?.is_member || !user) return;
    if (action === 'delete' && !window.confirm(`«${task.title}» حذف شود؟`)) return;
    actionLock.current = true; setActionLoading({ id: task.id, action }); setActionError(null); setNotice('');
    try {
      if (action === 'progress') {
        if (contentStatus(task) !== 'published') return;
        await backendApi.assignments.progress(task.id, task.personal_status !== 'done');
      } else if (action === 'delete') {
        if (!canModerate(task, group) && !canManageAssignment(task, user, group)) return;
        await backendApi.assignments.destroy(task.id);
      }
      assignmentsChanged();
      if (!alive.current) return;
      setNotice(action === 'delete' ? 'کار کلاس حذف شد.' : task.personal_status === 'done' ? 'کار به انجام‌نشده برگشت.' : 'کار برای شما انجام‌شده ثبت شد.');
      // Re-read server status, order and pagination; never infer overdue in the browser.
      await fetchAssignments();
    } catch (failure) {
      if (!alive.current) return;
      setActionError({ id: task.id, failure });
      if ([403, 404].includes(failure.status)) handleAccessLost(failure);
    } finally {
      actionLock.current = false;
      if (alive.current) setActionLoading(null);
    }
  };
  const closeEditor = useCallback(() => setEditor(null), []);
  const saved = (task) => {
    const created = !editor?.task;
    setEditor(null); setNotice('کار ذخیره شد.');
    if (created && task?.id) {
      const changed = changeFilters({ group: String(task.group), subject: '', kind: '', status: '', publication_status: contentStatus(task) });
      if (!changed) fetchAssignments();
    } else fetchAssignments();
  };

  return <section className={styles.container} dir="rtl" aria-labelledby="assignments-heading">
    <div className={styles.header}>
      <h2 id="assignments-heading">کارهای کلاس</h2>
      <Button size="sm" fullWidth={false} disabled={busy || groupsLoading || Boolean(groupsError) || !groups.length} onClick={() => { setNotice(''); setEditor({ task: null }); }}>کار جدید</Button>
    </div>
    <p className={styles.hint}>کارها به ترتیب نزدیک‌ترین موعد نمایش داده می‌شوند؛ کارهای بدون موعد در انتها هستند.</p>
    <fieldset className={styles.controls} disabled={busy}>
      <legend className={styles.srOnly}>فیلتر کارهای کلاس</legend>
      <div className={styles.tabs} aria-label="نمای کارها">
        <button type="button" className={`${styles.tab} ${publication === 'published' ? styles.activeTab : ''}`} aria-pressed={publication === 'published'} onClick={() => changeFilters({ publication_status: 'published' })}>کارهای منتشرشده</button>
        <button type="button" className={`${styles.tab} ${publication !== 'published' ? styles.activeTab : ''}`} aria-pressed={publication !== 'published'} onClick={() => changeFilters({ publication_status: 'pending' })}>پیشنهادها</button>
      </div>
      <div className={styles.filters}>
        {!fixedGroup && <label>کلاس<select value={groupFilter} disabled={groupsLoading || Boolean(groupsError)} onChange={(event) => changeFilters({ group: event.target.value })}>
          <option value="">همهٔ کلاس‌ها</option>
          {groupFilter && !groups.some((group) => String(group.id) === groupFilter) && <option value={groupFilter}>کلاس انتخاب‌شده</option>}
          {groups.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}
        </select></label>}
        <label>درس<select value={subjectFilter} disabled={subjectsLoading || Boolean(subjectsError)} onChange={(event) => changeFilters({ subject: event.target.value })}>
          <option value="">همهٔ درس‌ها</option>
          {subjectFilter && !subjects?.some((subject) => String(subject.id) === subjectFilter) && <option value={subjectFilter}>درس انتخاب‌شده</option>}
          {(subjects || []).map((subject) => <option key={subject.id} value={subject.id}>{subject.name}{!groupFilter ? ` — ${groups.find((group) => group.id === subject.group)?.name || 'کلاس'}` : ''}{subject.is_archived ? ' (بایگانی)' : ''}</option>)}
        </select></label>
        <label>نوع کار<select value={kindFilter} onChange={(event) => changeFilters({ kind: event.target.value })}><option value="">همهٔ انواع</option>{Object.entries(assignmentKinds).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        {publication === 'published' ? <label>وضعیت من<select value={personalFilter} onChange={(event) => changeFilters({ status: event.target.value })}><option value="">همهٔ وضعیت‌ها</option>{Object.entries(personalStatusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label> : <label>وضعیت انتشار<select value={publication} onChange={(event) => changeFilters({ publication_status: event.target.value })}>{['draft', 'pending', 'rejected'].map((value) => <option key={value} value={value}>{publicationLabel(value)}</option>)}</select></label>}
        <label>تعداد در صفحه<select value={size} onChange={(event) => changeFilters({ page_size: event.target.value })}>{[...new Set([20, 50, 100, size])].sort((a, b) => a - b).map((value) => <option key={value} value={value}>{value.toLocaleString('fa-IR')}</option>)}</select></label>
      </div>
    </fieldset>
    {publication === 'published' && <p className={styles.hint}>وضعیت انجام فقط برای خود شماست. «انجام‌نشده» کارهای عقب‌افتاده را هم شامل می‌شود.</p>}
    {(groupsLoading || subjectsLoading) && <p role="status" className={styles.hint}>در حال دریافت گزینه‌های فیلتر…</p>}
    {(groupsError || subjectsError) && <div role="alert" className={styles.errorBox}>{errorMessage(groupsError || subjectsError)}<Button size="sm" fullWidth={false} disabled={busy} onClick={() => { retryGroups(); retrySubjects(); }}>دریافت دوبارهٔ فیلترها</Button></div>}
    {notice && <p role="status" className={styles.notice}>{notice}</p>}
    {actionError && <p role="alert" className={styles.errorBox}>{errorMessage(actionError.failure)} وضعیت قبلی حفظ شده است؛ می‌توانید دوباره تلاش کنید.</p>}
    {loading ? <Loader /> : error ? <div role="alert" className={styles.errorBox}>
      {errorMessage(error)}
      <Button fullWidth={false} disabled={busy} onClick={fetchAssignments}>تلاش دوباره</Button>
      {page > 1 && <Button fullWidth={false} variant="outline" disabled={busy} onClick={() => changeFilters({})}>رفتن به صفحهٔ اول</Button>}
    </div> : <>
      {!rows(pageData).length ? <div className={styles.empty}>
        <p>{publication === 'published' ? 'کاری با این فیلترها پیدا نشد.' : `پیشنهاد ${publicationLabel(publication)} با این فیلترها وجود ندارد.`}</p>
        {!groupsLoading && !groupsError && !groups.length && <p>برای ساخت و دریافت کارها ابتدا عضو یک کلاس شوید.</p>}
      </div> : <div className={styles.list}>
        {rows(pageData).map((task) => {
          const group = groups.find((item) => String(item.id) === String(task.group));
          const subject = subjects?.find((item) => item.id === task.subject);
          const published = contentStatus(task) === 'published';
          const manageable = group?.is_member && user && (canModerate(task, group) || canManageAssignment(task, user, group));
          return <article key={task.id} className={styles.card} aria-labelledby={`assignment-${task.id}-title`}>
            <div className={styles.cardHeader}><h3 id={`assignment-${task.id}-title`}>{task.title}</h3><span className={styles.kind}>{assignmentKinds[task.kind] || 'تکلیف'}</span></div>
            {task.description && <p className={styles.description}>{task.description}</p>}
            <div className={styles.meta}>
              {group && <span>کلاس: {group.name}</span>}{subject && <span>درس: {subject.name}</span>}
              <span>موعد: {task.ends_at && !task.due_date && !group ? 'برای نمایش موعد، اطلاعات کلاس را دریافت کنید.' : assignmentDeadline(task, group?.timezone)}</span>
              {published && personalStatusLabels[task.personal_status] && <strong className={task.personal_status === 'overdue' ? styles.overdue : styles.personalStatus}>وضعیت من: {personalStatusLabels[task.personal_status]}</strong>}
            </div>
            <fieldset className={styles.cardControls} disabled={busy}>
              <legend className={styles.srOnly}>عملیات {task.title}</legend>
              {published && group?.is_member && personalStatusLabels[task.personal_status] && <Button size="sm" fullWidth={false} variant={task.personal_status === 'done' ? 'outline' : 'primary'}
                aria-label={`${task.personal_status === 'done' ? 'بازگرداندن به انجام‌نشده' : 'علامت‌گذاری انجام‌شده'}: ${task.title}`}
                loading={actionLoading?.id === task.id && actionLoading.action === 'progress'} onClick={() => perform(task, 'progress')}>
                {task.personal_status === 'done' ? 'بازگرداندن به انجام‌نشده' : 'انجام دادم'}
              </Button>}
              <PublicationActions content={task} resource="assignments" group={group} onChange={fetchAssignments}
                onBusyChange={(value) => { actionLock.current = value; setActionLoading(value ? { id: task.id, action: 'publication' } : null); }} onAccessLost={handleAccessLost} />
              {manageable && <div className={styles.actions}>
                <Button size="sm" fullWidth={false} variant="outline" onClick={() => setEditor({ task })}>ویرایش</Button>
                <Button size="sm" fullWidth={false} variant="danger" loading={actionLoading?.id === task.id && actionLoading.action === 'delete'} onClick={() => perform(task, 'delete')}>حذف</Button>
              </div>}
            </fieldset>
          </article>;
        })}
      </div>}
      <Pagination data={pageData} page={page} disabled={busy} onChange={(value) => { const next = new URLSearchParams(params); next.set('page', String(value)); setParams(next); }} />
    </>}
    {editor && <AssignmentEditor task={editor.task} groups={groups} initialGroup={groupFilter || (groups.length === 1 ? groups[0].id : '')}
      onClose={closeEditor} onSaved={saved} onAccessLost={handleAccessLost} />}
  </section>;
}
