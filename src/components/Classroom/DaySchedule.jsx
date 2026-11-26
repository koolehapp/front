import { periods } from '../../utils/schedule';
import styles from './Classroom.module.css';

export default function DaySchedule({ slots, onlyScheduled = false }) {
  const scheduled = slots.filter((slot) => slot.subject != null);
  if (onlyScheduled && !scheduled.length) return <p className={styles.empty}>برای امروز درسی ثبت نشده.</p>;
  const shownPeriods = onlyScheduled ? periods.filter((period) => scheduled.some((slot) => slot.period === period)) : periods;
  return <>
    {!slots.some((slot) => slot.subject !== null) && <p className={styles.empty}>برای این روز درسی ثبت نشده</p>}
    <ol className={styles.periods} aria-label="زنگ‌های روز">
      {shownPeriods.map((period) => {
        const slot = slots.find((item) => item.period === period);
        return <li key={period} className={styles.period}>
          <span className={styles.number}>زنگ {period.toLocaleString('fa-IR')}</span>
          <strong>{slot?.subject_name || 'خالی'}</strong>
        </li>;
      })}
    </ol>
  </>;
}
