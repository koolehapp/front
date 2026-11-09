import { useCallback, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { backendApi } from '../../services/backendApi';
import { useRemote } from '../../hooks/useRemote';
import { canEditGroup } from '../../utils/access';
import { rows, pageNumber } from '../../utils/pagination';
import { errorMessage } from '../../utils/errors';
import { setDashboardCache } from '../../state/dashboardCache';
import Button from '../Button/Button';
import Pagination from '../Pagination/Pagination';
import styles from './Classroom.module.css';

export default function SubjectsPanel({ group, onAccessLost }) {
  const [params, setParams] = useSearchParams();
  const page = pageNumber(params.get('subject_page'));
  const load = useCallback(() => backendApi.subjects.list({ group: group.id, page }), [group.id, page]);
  const { data, loading, error, refresh } = useRemote(load);
  const [editing, setEditing] = useState(null);
  const [working, setWorking] = useState(false);
  const [actionError, setActionError] = useState(null);
  const [notice, setNotice] = useState('');
  const lock = useRef(false);
  const formRef = useRef(null);
  const manager = canEditGroup(group);
  const perform = async (action) => {
    if (!manager || lock.current) return;
    lock.current = true; setWorking(true); setActionError(null); setNotice('');
    try {
      await action();
      setDashboardCache(null); setEditing(null); refresh(); setNotice('درس ذخیره شد.');
    } catch (failure) {
      setActionError(failure);
      if ([403, 404].includes(failure.status)) onAccessLost();
    } finally { lock.current = false; setWorking(false); }
  };
  const open = (subject = { name: '' }) => {
    setEditing({ ...subject }); setActionError(null); setNotice('');
    requestAnimationFrame(() => formRef.current?.querySelector('input')?.focus());
  };
  return <section className={styles.panel} aria-labelledby="subjects-heading">
    <div className={styles.toolbar}><h2 id="subjects-heading">درس‌های کلاس</h2>
      {manager && !editing && <Button fullWidth={false} size="sm" onClick={() => open()}>افزودن درس</Button>}
    </div>
    {notice && <p role="status">{notice}</p>}
    {actionError && <p role="alert">{errorMessage(actionError)}</p>}
    {editing && manager && <form ref={formRef} className={styles.form} onSubmit={(event) => {
      event.preventDefault();
      if (!editing.name.trim()) return;
      perform(() => editing.id
        ? backendApi.subjects.partialUpdate(editing.id, { name: editing.name.trim() })
        : backendApi.subjects.create({ group: group.id, name: editing.name.trim() }));
    }}>
      <h3>{editing.id ? 'ویرایش درس' : 'درس جدید'}</h3>
      <label>نام درس<input required maxLength={200} value={editing.name} disabled={working} onChange={(event) => setEditing({ ...editing, name: event.target.value })} /></label>
      <div className={styles.toolbar}><Button fullWidth={false} type="submit" loading={working} disabled={!editing.name.trim()}>ذخیرهٔ درس</Button>
        <Button fullWidth={false} variant="outline" disabled={working} onClick={() => { setEditing(null); setActionError(null); }}>انصراف</Button></div>
    </form>}
    {loading ? <p role="status">در حال دریافت درس‌ها…</p> : error ? <div role="alert">{errorMessage(error)}<Button fullWidth={false} onClick={refresh}>تلاش دوباره</Button></div> : <>
      {!rows(data).length && <p className={styles.empty}>هنوز درسی برای این کلاس ثبت نشده است.</p>}
      <ul className={styles.list}>{rows(data).map((subject) => <li key={subject.id} className={styles.subject}>
        <div><h3>{subject.name}</h3>{subject.is_archived && <p><span className="status-label">بایگانی‌شده</span></p>}</div>
        {manager && <div className={styles.toolbar}>
          <Button size="sm" fullWidth={false} variant="outline" disabled={working || Boolean(editing)} aria-label={`ویرایش ${subject.name}`} onClick={() => open(subject)}>ویرایش</Button>
          <Button size="sm" fullWidth={false} variant="outline" disabled={working || Boolean(editing)} aria-label={`${subject.is_archived ? 'بازگرداندن' : 'بایگانی'} ${subject.name}`} onClick={() => perform(() => backendApi.subjects.partialUpdate(subject.id, { is_archived: !subject.is_archived }))}>{subject.is_archived ? 'بازگرداندن' : 'بایگانی'}</Button>
        </div>}
      </li>)}</ul>
      <Pagination data={data} page={page} disabled={working || Boolean(editing)} onChange={(value) => { const next = new URLSearchParams(params); next.set('subject_page', value); setParams(next); }} />
    </>}
  </section>;
}
