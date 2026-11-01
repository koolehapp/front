import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Button from '../Button/Button';
import { backendApi } from '../../services/backendApi';
import { rows } from '../../utils/access';
import { practiceCards } from '../../utils/studySession';
import { getDashboardCache, setDashboardCache } from '../../state/dashboardCache';
import styles from './ReviewPanel.module.css';

export default function ReviewPanel({ user, refreshKey }) {
  const navigate = useNavigate();
  const [due, setDue] = useState({ status: 'loading', count: null });
  const [retry, setRetry] = useState(0);
  const [starting, setStarting] = useState('');
  const [error, setError] = useState('');
  const locked = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    let active = true;
    backendApi.study.dueCards().then((data) => {
      if (!active) return;
      const count = rows(data).length;
      setDue({ status: 'ready', count });
      setDashboardCache({ ...(getDashboardCache() || {}), dueCount: count });
    }).catch(() => {
      if (active) setDue({ status: 'error', count: null });
    });
    return () => { active = false; };
  }, [retry, refreshKey]);

  const start = async (mode) => {
    if (locked.current) return;
    locked.current = true;
    setStarting(mode);
    setError('');
    try {
      const cards = mode === 'practice'
        ? await practiceCards(backendApi, user)
        : rows(await backendApi.study.dueCards());
      if (!mounted.current) return;
      if (!cards.length) {
        if (mode === 'due') setDue({ status: 'ready', count: 0 });
        else setError('هنوز کارتی برای تمرین نداری. یک دسته بساز یا دسته‌ای را دنبال کن.');
        return;
      }
      navigate(mode === 'practice' ? '/study?mode=practice' : '/study', {
        state: { prefetchedCards: cards, prefetchedDeckCode: null, prefetchedMode: mode },
      });
    } catch {
      if (mounted.current) setError('کارت‌ها دریافت نشدند. دوباره روی دکمه بزن تا تلاش کنیم.');
    } finally {
      locked.current = false;
      if (mounted.current) setStarting('');
    }
  };

  return (
    <section className={styles.panel} aria-labelledby="review-heading">
      <div className={styles.intro}>
        <span className={styles.icon} aria-hidden="true">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><rect x="7" y="6" width="13" height="15" rx="3" /><path d="M15 3H6a3 3 0 0 0-3 3v10M11 12h5m-5 4h3" /></svg>
        </span>
        <div>
          <h2 id="review-heading">{due.status === 'ready' && due.count === 0 ? 'مرور امروزت کامل شده' : 'وقت مرور کارت‌هاست'}</h2>
          <p className={styles.status} role="status">
            {due.status === 'loading' ? 'در حال بررسی کارت‌های آمادهٔ مرور…' : due.status === 'error' ? 'تعداد کارت‌های امروز دریافت نشد.' : due.count === 0 ? 'اگر دوست داری، می‌تونی آزاد تمرین کنی.' : <>امروز <strong>{due.count.toLocaleString('fa-IR')}</strong> کارت آمادهٔ مرور داری.</>}
          </p>
          {due.status === 'error' && <button className={styles.retry} type="button" disabled={Boolean(starting)} onClick={() => { setDue({ status: 'loading', count: null }); setRetry((value) => value + 1); }}>تلاش دوباره</button>}
        </div>
      </div>
      <div className={styles.actions}>
        <div className={styles.choice}>
          <Button className={styles.primary} fullWidth onClick={() => start('due')} disabled={Boolean(starting) || due.status !== 'ready' || due.count === 0} loading={starting === 'due'} aria-describedby="due-description">مرور امروز</Button>
          <span id="due-description" className={styles.description}>بر اساس برنامهٔ یادگیری</span>
        </div>
        <div className={styles.choice}>
          <Button variant="outline" className={styles.secondary} fullWidth onClick={() => start('practice')} disabled={Boolean(starting) || !user} loading={starting === 'practice'} aria-describedby="practice-description">تمرین همهٔ کارت‌ها</Button>
          <span id="practice-description" className={styles.description}>بدون تغییر برنامهٔ مرور</span>
        </div>
      </div>
      {error && <p className={styles.error} role="alert">{error}</p>}
    </section>
  );
}
