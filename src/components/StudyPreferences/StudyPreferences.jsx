import { useCallback, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { backendApi } from '../../services/backendApi';
import { useRemote } from '../../hooks/useRemote';
import { errorMessage, persianDate } from '../../utils/errors';
import { pageNumber } from '../../utils/pagination';
import { ratings } from '../../utils/studySession';
import { setDashboardCache } from '../../state/dashboardCache';
import Button from '../Button/Button';
import Pagination from '../Pagination/Pagination';
import styles from './StudyPreferences.module.css';

export default function StudyPreferences() {
  const load = useCallback(() => backendApi.study.settings(), []);
  const { data, loading, error, refresh } = useRemote(load);
  const [historyOpen, setHistoryOpen] = useState(false);
  return <section className={styles.panel} id="study-settings" aria-labelledby="study-settings-heading">
    <h2 id="study-settings-heading">مطالعهٔ من</h2>
    {loading ? <p role="status">در حال دریافت تنظیمات…</p> : error ? <div role="alert"><p>{errorMessage(error)}</p><Button variant="outline" onClick={refresh}>دریافت دوبارهٔ تنظیمات</Button></div> : <SettingsForm initial={data.daily_new_limit} />}
    <details id="study-history" open={historyOpen} onToggle={(event) => setHistoryOpen(event.currentTarget.open)}><summary>تاریخچهٔ مرور من</summary>{historyOpen && <ReviewHistory />}</details>
  </section>;
}

function SettingsForm({ initial }) {
  const [limit, setLimit] = useState(String(initial));
  const [saved, setSaved] = useState(initial);
  const [working, setWorking] = useState(false);
  const [failure, setFailure] = useState('');
  const [success, setSuccess] = useState(false);
  const lock = useRef(false);
  const valid = /^\d+$/.test(limit) && Number(limit) >= 0 && Number(limit) <= 100;
  const save = async (event) => {
    event.preventDefault();
    if (lock.current || !valid) return;
    lock.current = true; setWorking(true); setFailure(''); setSuccess(false);
    try {
      const result = await backendApi.study.saveSettings({ daily_new_limit: Number(limit) });
      setSaved(result.daily_new_limit); setSuccess(true); setDashboardCache(null);
    } catch (error) { setFailure(errorMessage(error)); }
    finally { lock.current = false; setWorking(false); }
  };
  return <form onSubmit={save} className="form-stack" noValidate>
    <label htmlFor="daily-new-limit">سقف کارت‌های جدید روزانه<input id="daily-new-limit" type="number" inputMode="numeric" min={0} max={100} step={1} value={limit} disabled={working} aria-invalid={!valid} aria-describedby="daily-limit-hint daily-limit-validation" onChange={(event) => { setLimit(event.target.value); setSuccess(false); }} /></label>
    <p id="daily-limit-hint">این سقف برای مجموع دسته‌های فعال است. صفر، معرفی کارت جدید را متوقف می‌کند؛ مرور کارت‌های موعدرسیده ادامه دارد.</p>
    <p id="daily-limit-validation" className="field-error">{!valid ? 'یک عدد صحیح بین صفر و ۱۰۰ وارد کنید.' : ''}</p>
    {failure && <p role="alert">{failure}</p>}
    {success && <p role="status">تنظیمات مطالعه ذخیره شد.</p>}
    <Button type="submit" variant="outline" disabled={!valid || Number(limit) === saved} loading={working}>ذخیرهٔ تنظیمات مطالعه</Button>
  </form>;
}

function ReviewHistory() {
  const [params, setParams] = useSearchParams();
  const page = pageNumber(params.get('history_page'));
  const load = useCallback(() => backendApi.study.history({ page }), [page]);
  const { data, loading, error, refresh } = useRemote(load);
  const changePage = (value) => { const next = new URLSearchParams(params); next.set('history_page', String(value)); setParams(next, { preventScrollReset: true }); };
  return <div className={styles.history}>
    <p>فقط مرورهای ثبت‌شدهٔ خودت نمایش داده می‌شوند.</p>
    {loading ? <p role="status">در حال دریافت تاریخچه…</p> : error ? <div role="alert"><p>{errorMessage(error)}</p><Button onClick={refresh} variant="outline">دریافت دوبارهٔ تاریخچه</Button></div> : <>
      {!data.results.length ? <p>هنوز مروری ثبت نکرده‌ای.</p> : <ol className={styles.list}>{data.results.map((event) => <li key={event.event_id}>
        <span>کارت {event.flashcard_id.toLocaleString('fa-IR')} · {ratings.find((rating) => rating.value === event.rating)?.label || event.rating}</span>
        <time dateTime={event.reviewed_at}>{persianDate(event.reviewed_at)}، {new Intl.DateTimeFormat('fa-IR', { timeStyle: 'short', timeZone: 'Asia/Tehran' }).format(new Date(event.reviewed_at))}</time>
      </li>)}</ol>}
      <Pagination data={data} page={page} onChange={changePage} />
    </>}
  </div>;
}
