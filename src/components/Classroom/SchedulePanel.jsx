import { useCallback, useEffect, useRef, useState } from 'react';
import { backendApi } from '../../services/backendApi';
import { useRemote } from '../../hooks/useRemote';
import { canEditGroup } from '../../utils/access';
import { allPages } from '../../utils/pagination';
import { errorMessage, persianDate } from '../../utils/errors';
import { mergeWeek, periods, slotKey, weekdays, weekPayload, weekSlots } from '../../utils/schedule';
import { setDashboardCache } from '../../state/dashboardCache';
import Button from '../Button/Button';
import DaySchedule from './DaySchedule';
import styles from './Classroom.module.css';

export default function SchedulePanel({ group, onAccessLost }) {
  const [view, setView] = useState('day');
  const [weekday, setWeekday] = useState('');
  const [editing, setEditing] = useState(false);
  const [revision, setRevision] = useState(0);
  const [notice, setNotice] = useState('');
  return <section className={styles.panel} aria-labelledby="schedule-heading">
    <h2 id="schedule-heading">برنامهٔ کلاس</h2>
    {editing ? <ScheduleEditor group={group} onAccessLost={onAccessLost} onClose={(saved) => {
      setEditing(false);
      if (saved) { setRevision((value) => value + 1); setNotice('برنامهٔ هفته ذخیره شد.'); }
    }} /> : <>
      <div className={styles.toolbar}>
        <Button fullWidth={false} variant={view === 'day' ? 'primary' : 'outline'} aria-pressed={view === 'day'} onClick={() => setView('day')}>نمای روز</Button>
        <Button fullWidth={false} variant={view === 'week' ? 'primary' : 'outline'} aria-pressed={view === 'week'} onClick={() => setView('week')}>کل هفته</Button>
        {canEditGroup(group) && <Button fullWidth={false} variant="outline" onClick={() => { setEditing(true); setNotice(''); }}>ویرایش برنامه</Button>}
      </div>
      {notice && <p role="status">{notice}</p>}
      {view === 'day' ? <>
        <div className={styles.toolbar}>
          <label>روز برنامه<select value={weekday} onChange={(event) => setWeekday(event.target.value)}><option value="">امروز</option>{weekdays.map((name, day) => <option key={day} value={day}>{name}</option>)}</select></label>
          <Button fullWidth={false} variant="outline" onClick={() => { setWeekday(''); setRevision((value) => value + 1); }}>امروز</Button>
        </div>
        <ScheduleDay key={`${group.id}:${weekday}:${revision}`} group={group} weekday={weekday} onAccessLost={onAccessLost} />
      </> : <ScheduleWeek key={`${group.id}:${revision}`} group={group} onAccessLost={onAccessLost} />}
    </>}
  </section>;
}

function ScheduleDay({ group, weekday, onAccessLost }) {
  const load = useCallback(() => backendApi.groups.day(group.id, weekday === '' ? {} : { weekday: Number(weekday) }), [group.id, weekday]);
  const { data, loading, error, refresh } = useRemote(load);
  useEffect(() => { if ([403, 404].includes(error?.status)) onAccessLost(); }, [error, onAccessLost]);
  useEffect(() => {
    const focus = () => refresh();
    window.addEventListener('focus', focus);
    return () => window.removeEventListener('focus', focus);
  });
  if (error) return <Failure error={error} retry={refresh} />;
  if (loading || !data) return <p role="status">در حال دریافت برنامهٔ روز…</p>;
  return <div>
    <h3>{weekdays[data.weekday]}</h3>
    {weekday === '' ? <p>امروز، <time dateTime={data.date}>{persianDate(data.date)}</time></p> : <p className={styles.notice}>برنامهٔ تکرارشوندهٔ {weekdays[data.weekday]}</p>}
    <p>منطقهٔ زمانی کلاس: <bdi>{data.timezone}</bdi></p>
    <DaySchedule slots={data.slots} />
  </div>;
}

function ScheduleWeek({ group, onAccessLost }) {
  const load = useCallback(async () => {
    const data = await backendApi.groups.schedule(group.id);
    return { ...data, slots: weekSlots(data.slots) };
  }, [group.id]);
  const { data, loading, error, refresh } = useRemote(load);
  useEffect(() => { if ([403, 404].includes(error?.status)) onAccessLost(); }, [error, onAccessLost]);
  if (loading || (!data && !error)) return <p role="status">در حال دریافت برنامهٔ هفته…</p>;
  if (error) return <Failure error={error} retry={refresh} />;
  return <><p>منطقهٔ زمانی کلاس: <bdi>{data.timezone}</bdi></p><Week slots={data.slots} /></>;
}

function Week({ slots, renderSlot }) {
  return <div className={styles.week}>{weekdays.map((name, weekday) => <section className={styles.day} key={weekday} aria-label={name}>
    <h3>{name}</h3>
    {renderSlot ? <div className={styles.periods}>{periods.map((period) => renderSlot(slots.find((slot) => slot.weekday === weekday && slot.period === period)))}</div>
      : <DaySchedule slots={slots.filter((slot) => slot.weekday === weekday)} />}
  </section>)}</div>;
}

function Failure({ error, retry }) {
  return <div role="alert"><p>{errorMessage(error)}</p><Button fullWidth={false} variant="outline" onClick={retry}>تلاش دوباره</Button></div>;
}

function ScheduleEditor({ group, onClose, onAccessLost }) {
  const load = useCallback(async () => {
    const [week, subjects] = await Promise.all([backendApi.groups.schedule(group.id), allPages(backendApi.subjects.list, { group: group.id })]);
    weekPayload(week, week.slots);
    return { week: { ...week, slots: weekSlots(week.slots) }, subjects: subjects.filter((item) => item.group === group.id) };
  }, [group.id]);
  const { data, loading, error, refresh } = useRemote(load);
  useEffect(() => { if ([403, 404].includes(error?.status)) onAccessLost(); }, [error, onAccessLost]);
  if (loading || (!data && !error)) return <p role="status">در حال دریافت برنامه و درس‌ها…</p>;
  if (error) return <><Failure error={error} retry={refresh} /><Button fullWidth={false} variant="outline" onClick={() => onClose(false)}>بازگشت</Button></>;
  return <WeekForm initial={data.week} subjects={data.subjects} group={group} onClose={onClose} onAccessLost={onAccessLost} />;
}

function WeekForm({ initial, subjects: initialSubjects, group, onClose, onAccessLost }) {
  const [base, setBase] = useState(initial);
  const [slots, setSlots] = useState(initial.slots);
  const [subjects, setSubjects] = useState(initialSubjects);
  const [conflicts, setConflicts] = useState([]);
  const [choices, setChoices] = useState({});
  const [needsReload, setNeedsReload] = useState(false);
  const [error, setError] = useState(null);
  const [working, setWorking] = useState(false);
  const [notice, setNotice] = useState('');
  const lock = useRef(false);
  const heading = useRef(null);
  useEffect(() => { heading.current?.focus(); }, []);
  const nameOf = (slot) => subjects.find((item) => item.id === slot.subject)?.name || slot.subject_name || 'خالی';
  const invalid = slots.some((slot) => slot.subject !== null && !subjects.some((subject) => subject.id === slot.subject && !subject.is_archived));
  const unresolved = conflicts.some(({ key }) => !choices[key]);
  const reconcile = async () => {
    const [remote, latestSubjects] = await Promise.all([backendApi.groups.schedule(group.id), allPages(backendApi.subjects.list, { group: group.id })]);
    weekPayload(remote, remote.slots);
    const merged = mergeWeek(base.slots, slots, remote.slots);
    setBase(remote); setSlots(merged.slots); setConflicts(merged.conflicts); setChoices({});
    setSubjects(latestSubjects.filter((subject) => subject.group === group.id));
    setNeedsReload(false);
    setNotice('نسخهٔ تازه دریافت شد؛ تغییرهای شما حفظ شدند. پیش از ذخیره، اختلاف‌ها را بررسی کنید.');
  };
  const perform = async (reloadOnly = false) => {
    if (lock.current || !canEditGroup(group)) return;
    lock.current = true; setWorking(true); setError(null); setNotice('');
    try {
      if (reloadOnly) await reconcile();
      else {
        if (invalid || unresolved || needsReload) return;
        await backendApi.groups.saveSchedule(group.id, weekPayload(base, slots));
        setDashboardCache(null); onClose(true);
      }
    } catch (failure) {
      if (failure.status === 409 && failure.code === 'version_conflict') {
        setNeedsReload(true);
        try { await reconcile(); } catch (reloadFailure) {
          setError(reloadFailure);
          if ([403, 404].includes(reloadFailure.status)) onAccessLost();
        }
      } else {
        setError(failure);
        if (failure.code === 'invalid_subject') setNeedsReload(true);
        if ([403, 404].includes(failure.status)) onAccessLost();
      }
    } finally { lock.current = false; setWorking(false); }
  };
  return <form onSubmit={(event) => { event.preventDefault(); perform(); }}>
    <h3 ref={heading} tabIndex={-1}>ویرایش برنامهٔ هفته</h3>
    <p>برای هر زنگ یک درس انتخاب کنید یا آن را خالی بگذارید.</p>
    {notice && <p role="status" className={styles.notice}>{notice}</p>}
    {error && <p role="alert">{error.code === 'invalid_subject' ? 'یکی از درس‌ها بایگانی شده یا متعلق به این کلاس نیست. برنامه و درس‌ها را تازه کنید.' : errorMessage(error)}</p>}
    {needsReload && <Button fullWidth={false} variant="outline" loading={working} onClick={() => perform(true)}>دریافت نسخهٔ تازه با حفظ تغییرها</Button>}
    {invalid && <p role="alert">درس بایگانی‌شده یا نامعتبر در برنامه است؛ پیش از ذخیره آن زنگ را خالی کنید یا درس فعال دیگری انتخاب کنید.</p>}
    {conflicts.length > 0 && <section className={styles.conflict} aria-label="اختلاف‌های برنامه">
      <h4>این زنگ‌ها هم‌زمان تغییر کرده‌اند</h4>
      {conflicts.map((conflict) => <fieldset key={conflict.key} disabled={working}>
        <legend>{weekdays[conflict.mine.weekday]}، زنگ {conflict.mine.period.toLocaleString('fa-IR')}</legend>
        {['mine', 'theirs'].map((choice) => <label key={choice}><input type="radio" name={`conflict-${conflict.key}`} checked={choices[conflict.key] === choice} onChange={() => {
          setChoices((current) => ({ ...current, [conflict.key]: choice }));
          setSlots((current) => current.map((slot) => slotKey(slot) === conflict.key ? conflict[choice] : slot));
        }} />{choice === 'mine' ? 'انتخاب من' : 'نسخهٔ تازه'}: {nameOf(conflict[choice])}</label>)}
      </fieldset>)}
    </section>}
    <Week slots={slots} renderSlot={(slot) => {
      const selected = subjects.find((subject) => subject.id === slot.subject);
      return <label key={slotKey(slot)} className={styles.period}>
        <span className={styles.number}>{weekdays[slot.weekday]}، زنگ {slot.period.toLocaleString('fa-IR')}</span>
        <strong>{nameOf(slot)}</strong>
        <select value={slot.subject ?? ''} disabled={working || needsReload || conflicts.some((item) => item.key === slotKey(slot) && !choices[item.key])} onChange={(event) => {
          const subject = event.target.value === '' ? null : Number(event.target.value);
          setSlots((current) => current.map((item) => slotKey(item) === slotKey(slot) ? { ...item, subject, subject_name: subjects.find((item) => item.id === subject)?.name || null } : item));
        }}>
          <option value="">خالی</option>
          {slot.subject !== null && (!selected || selected.is_archived) && <option value={slot.subject} disabled>{nameOf(slot)} (بایگانی یا نامعتبر)</option>}
          {subjects.filter((subject) => !subject.is_archived).map((subject) => <option value={subject.id} key={subject.id}>{subject.name}</option>)}
        </select>
      </label>;
    }} />
    <div className={styles.toolbar}>
      <Button type="submit" fullWidth={false} loading={working} disabled={invalid || unresolved || needsReload}>ذخیرهٔ برنامه</Button>
      <Button fullWidth={false} variant="outline" disabled={working} onClick={() => onClose(false)}>انصراف از ویرایش</Button>
    </div>
  </form>;
}
