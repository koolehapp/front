import ButtonLink from '../Button/ButtonLink';
import styles from './ReviewPanel.module.css';
export default function ReviewPanel({ summary }) {
  return <section className={styles.panel} aria-labelledby="review-heading">
    <div className={styles.intro}><span className={styles.icon} aria-hidden="true"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><rect x="7" y="6" width="13" height="15" rx="3" /><path d="M15 3H6a3 3 0 0 0-3 3v10M11 12h5m-5 4h3" /></svg></span><div>
      <h2 id="review-heading">{summary.due_count ? 'وقت مرور کارت‌هاست' : 'مرور امروزت کامل شده'}</h2>
      <p className={styles.status}>امروز <strong>{summary.due_count.toLocaleString('fa-IR')}</strong> کارت آمادهٔ مرور داری.</p>
      <p className={styles.status}>{summary.review_count.toLocaleString('fa-IR')} مرور · {summary.recall_count.toLocaleString('fa-IR')} یادآوری گزارش‌شده · {summary.new_remaining.toLocaleString('fa-IR')} کارت جدید باقی‌مانده</p>
    </div></div>
    <div className={styles.actions}><ButtonLink to="/study" variant="primary">مرور امروز</ButtonLink><ButtonLink to="/deck/free">مرور آزاد</ButtonLink></div>
  </section>;
}
