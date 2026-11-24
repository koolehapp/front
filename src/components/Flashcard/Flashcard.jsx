import { useEffect, useRef } from 'react';
import styles from './Flashcard.module.css';

export default function Flashcard({ front, back, revealed, identity }) {
  const question = useRef(null);
  const answer = useRef(null);
  useEffect(() => { question.current?.focus(); }, [identity]);
  useEffect(() => { if (revealed) answer.current?.focus(); }, [revealed]);
  return <section className={styles.card} aria-label="کارت مطالعه">
    <div className={styles.face}>
      <h2 ref={question} tabIndex={-1} className={styles.label}>سؤال</h2>
      <p className={styles.text} dir="auto">{front}</p>
    </div>
    {revealed && <div className={`${styles.face} ${styles.back}`}>
      <h2 ref={answer} tabIndex={-1} className={styles.label}>پاسخ</h2>
      <p className={styles.text} dir="auto">{back}</p>
    </div>}
  </section>;
}
