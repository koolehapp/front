import { periods } from '../../utils/schedule';
import styles from './Classroom.module.css';

export default function DaySchedule({ slots }) {
  return <>
    {!slots.some((slot) => slot.subject !== null) && <p className={styles.empty}>برای این روز درسی ثبت نشده</p>}
    <ol className={styles.periods} aria-label="زنگ‌های روز">
      {periods.map((period) => {
        const slot = slots.find((item) => item.period === period);
        return <li key={period} className={styles.period}>
          <span className={styles.number}>زنگ {period.toLocaleString('fa-IR')}</span>
          <strong>{slot?.subject_name || 'خالی'}</strong>
        </li>;
      })}
    </ol>
  </>;
}
