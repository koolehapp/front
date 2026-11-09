import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom';
import { backendApi } from '../../services/backendApi';
import { useRemote } from '../../hooks/useRemote';
import { rows } from '../../utils/pagination';
import { errorMessage, persianDate } from '../../utils/errors';
import { assignmentDeadline } from '../../utils/assignmentForm';
import Button from '../../components/Button/Button';
import ButtonLink from '../../components/Button/ButtonLink';
import DeckCard from '../../components/DeckCard/DeckCard';
import Loader from '../../components/Loader/Loader';
import ReviewPanel from '../../components/ReviewPanel/ReviewPanel';
import styles from './DashboardHome.module.css';
import DaySchedule from '../../components/Classroom/DaySchedule';
export default function DashboardHome() {
  const location = useLocation();
  const [params] = useSearchParams();
  const group = params.get('group') || '';
  const subject = params.get('subject') || '';
  const load = useCallback(() => Promise.all([backendApi.home({ group, subject }), backendApi.groups.list()]), [group, subject]);
  const { data, loading, error, refresh } = useRemote(load);
  useEffect(() => {
    window.addEventListener('assignments:changed', refresh);
    return () => window.removeEventListener('assignments:changed', refresh);
  }, [refresh]);
  if (params.get('view') === 'discover' || params.get('search') || params.get('category')) {
    const next = new URLSearchParams(params); next.delete('view');
    if (params.get('view') === 'discover') next.set('visibility', 'public');
    return <Navigate to={`/decks?${next}`} replace />;
  }
  const [home, groupData] = data || [];
  const groups = rows(groupData).filter((item) => item.is_member);
  return <div className={styles.container}>
    <Link className={styles.createDeck} aria-label="ساخت دسته" title="ساخت دسته" to="/deck/new" state={{ backgroundLocation: location }}>＋</Link>
    {loading && !data ? <Loader /> : error && !data ? <div role="alert" className={styles.emptyState}>{errorMessage(error)}<Button onClick={refresh}>تلاش دوباره</Button></div> : <>
      {error && <p role="alert" className={styles.emptyState}>به‌روزرسانی کامل نشد؛ اطلاعات قبلی نمایش داده می‌شود. <Button size="sm" fullWidth={false} onClick={refresh}>تلاش دوباره</Button></p>}
      <ReviewPanel summary={home} />
      {!home.decks.length ? <p className={styles.emptyState}>هنوز دسته‌ای نداری. دسته بساز یا دسته‌ای را برای مطالعه انتخاب کن.</p> : <div className={styles.deckGrid}>{home.decks.map((deck) => <DeckCard key={deck.code} deck={deck} group={groups.find((item) => item.id === deck.group)} onChange={refresh} />)}</div>}
      <p><Link to="/decks">همهٔ دسته‌ها</Link></p>
      {groups.length > 0 && <TodaySummary groups={groups} />}
      <section className="summary-box"><h2>کارهای پیش رو</h2>
        {!home.assignments.length ? <p>کار انجام‌نشده‌ای برای نمایش نیست.</p> : home.assignments.map((item) => <p key={item.id}><Link to={`/assignments?group=${item.group}`}>{item.title}</Link> · {assignmentDeadline(item, groups.find((entry) => entry.id === item.group)?.timezone)}</p>)}
        <ButtonLink to="/assignments">همهٔ کارهای کلاس</ButtonLink>
      </section>
    </>}
  </div>;
}
function TodaySummary({ groups }) {
  const [selected, setSelected] = useState(String(groups[0].id));
  const current = groups.find((item) => String(item.id) === selected) || groups[0];
  return <section className="summary-box"><h2>برنامهٔ امروز</h2>
    {groups.length > 1 && <label className="form-stack">کلاس برنامهٔ امروز<select value={String(current.id)} onChange={(e) => setSelected(e.target.value)}>{groups.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
    <TodayClass key={current.id} group={current} /><ButtonLink to="/groups">همهٔ کلاس‌ها</ButtonLink></section>;
}
function TodayClass({ group }) {
  const load = useCallback(() => backendApi.groups.day(group.id), [group.id]);
  const { data, loading, error, refresh } = useRemote(load);
  return <div className="publication"><h3><Link to={`/groups/${group.id}`}>{group.name}</Link></h3>
    {loading ? <p role="status">دریافت برنامه…</p> : error ? <><p role="alert">{errorMessage(error)}</p><Button size="sm" onClick={refresh}>تلاش دوباره</Button></> : <>
      <p>{persianDate(data.date)}</p>
      <DaySchedule slots={data.slots} />
      <Link to={`/groups/${group.id}?section=schedule`}>مشاهدهٔ برنامهٔ هفته</Link>
    </>}
  </div>;
}
