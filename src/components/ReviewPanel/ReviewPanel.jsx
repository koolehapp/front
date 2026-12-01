import { useEffect, useRef } from 'react';
import Button from '../Button/Button';
import ButtonLink from '../Button/ButtonLink';
import styles from './ReviewPanel.module.css';
export default function ReviewPanel({ summary, error, staleAt, onRetry }) {
  const alert = useRef(null);
  useEffect(() => { if (error) alert.current?.focus(); }, [error]);
  const due = summary?.due_count > 0;
  const title = !summary ? 'مرور امروز' : due ? 'وقت مرور کارت‌هاست' : 'مرور امروز کامل شد';
  return <section className={styles.panel} aria-labelledby="review-heading">
    <div className={styles.intro}><span className={styles.icon} aria-hidden="true"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><rect x="7" y="6" width="13" height="15" rx="3" /><path d="M15 3H6a3 3 0 0 0-3 3v10M11 12h5m-5 4h3" /></svg></span><div>
      <div className={styles.heading}>
        <h2 id="review-heading">{title}</h2>
        {staleAt && <span className={styles.stale}>دادهٔ قبلی · <time dateTime={new Date(staleAt).toISOString()}>{new Date(staleAt).toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' })}</time></span>}
      </div>
      {summary && <>
        <p className={styles.status}>{due ? <>امروز <strong>{summary.due_count.toLocaleString('fa-IR')}</strong> کارت آمادهٔ مرور داری.</> : 'کارت سررسیده‌ای نمانده.'}</p>
        <p className={styles.status}>{summary.review_count.toLocaleString('fa-IR')} مرور امروز · {summary.new_remaining ? `${summary.new_remaining.toLocaleString('fa-IR')} کارت جدید باقی‌مانده` : <><span aria-hidden="true">ⓘ </span>سقف کارت جدید امروز پر شده</>}</p>
      </>}
    </div></div>
    {summary && <div className={styles.actions}>{due && <ButtonLink to="/study" variant="primary" className={styles.primary}>مرور امروز</ButtonLink>}<ButtonLink to="/study?mode=practice">مرور آزاد</ButtonLink></div>}
    {error && <div className={styles.error}><p role="alert" tabIndex={-1} ref={alert}>{error}</p><Button size="sm" variant="outline" fullWidth={false} onClick={onRetry}>تلاش دوباره</Button></div>}
  </section>;
}
