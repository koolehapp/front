import { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { backendApi } from '../../services/backendApi';
import { useRemote } from '../../hooks/useRemote';
import { persianDate } from '../../utils/errors';
import Button from '../Button/Button';
import ButtonLink from '../Button/ButtonLink';
import Skeleton from '../Skeleton/Skeleton';
import DaySchedule from './DaySchedule';
import styles from './TodayScheduleModal.module.css';

const errorCopy = 'دریافت اطلاعات انجام نشد. دوباره تلاش کنید.';

export default function TodayScheduleModal({ groups, groupsLoading, groupsError, onRetryGroups, onClose }) {
  const [selected, setSelected] = useState('');
  const dialog = useRef(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; }, [onClose]);
  useEffect(() => {
    const before = document.activeElement;
    const node = dialog.current;
    node?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const keydown = (event) => {
      if (event.key === 'Escape') { event.preventDefault(); onCloseRef.current(); return; }
      if (event.key !== 'Tab') return;
      const items = [...node.querySelectorAll('button:not(:disabled), a[href], select:not(:disabled), input:not(:disabled)')];
      if (!items.length) { event.preventDefault(); node.focus(); return; }
      const first = items[0];
      const last = items.at(-1);
      if (event.shiftKey && (document.activeElement === first || document.activeElement === node)) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    node?.addEventListener('keydown', keydown);
    return () => {
      node?.removeEventListener('keydown', keydown);
      document.body.style.overflow = previousOverflow;
      before?.focus();
    };
  }, []);

  if (groupsError?.status === 401) return <Navigate to="/login" replace />;
  const current = groups.find((item) => String(item.id) === selected) || groups[0];

  return <div className={styles.overlay} onClick={onClose}>
    <div ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="today-schedule-title" className={styles.modal} onClick={(event) => event.stopPropagation()}>
      <header className={styles.header}>
        <h2 id="today-schedule-title">برنامهٔ امروز</h2>
        <button type="button" className={styles.close} onClick={onClose} aria-label="بستن">✕</button>
      </header>
      <div className={styles.body}>
        {groupsLoading ? <><p role="status" className={styles.visuallyHidden}>در حال دریافت کلاس‌ها…</p><div aria-busy="true"><Skeleton /></div></>
          : groupsError ? <div className={styles.error}><p role="alert">{errorCopy}</p><Button size="sm" variant="outline" fullWidth={false} onClick={onRetryGroups}>تلاش دوباره</Button></div>
          : !current ? <div className={styles.empty}><p>هنوز عضو کلاسی نیستی.</p><ButtonLink to="/groups">پیوستن به کلاس</ButtonLink></div>
          : <>
            {groups.length > 1 && <label className={styles.select}>کلاس برنامهٔ امروز<select value={String(current.id)} onChange={(event) => setSelected(event.target.value)}>{groups.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
            <TodayClass key={current.id} group={current} />
          </>}
      </div>
    </div>
  </div>;
}

function TodayClass({ group }) {
  const load = useCallback(() => backendApi.groups.day(group.id), [group.id]);
  const { data, loading, error, refresh } = useRemote(load);
  if (error?.status === 401) return <Navigate to="/login" replace />;
  return <div className={styles.classBlock}>
    <div className={styles.classHeader}>
      <h3>{group.name}</h3>
      {data?.date && <p>{persianDate(data.date)}</p>}
    </div>
    {loading ? <><p role="status" className={styles.visuallyHidden}>در حال دریافت برنامهٔ امروز…</p><div aria-busy="true"><Skeleton /></div></>
      : error ? <div className={styles.error}><p role="alert">{errorCopy}</p><Button size="sm" variant="outline" fullWidth={false} onClick={refresh}>تلاش دوباره</Button></div>
      : <DaySchedule slots={data?.slots || []} onlyScheduled />}
  </div>;
}
