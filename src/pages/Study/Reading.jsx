import { useCallback, useContext, useState } from 'react';
import { useParams } from 'react-router-dom';
import { AuthContext } from '../../contexts/auth-context';
import { backendApi } from '../../services/backendApi';
import { useRemote } from '../../hooks/useRemote';
import { practiceCards } from '../../utils/studySession';
import { errorMessage } from '../../utils/errors';
import Flashcard from '../../components/Flashcard/Flashcard';
import Button from '../../components/Button/Button';
import ButtonLink from '../../components/Button/ButtonLink';
import Loader from '../../components/Loader/Loader';
import styles from './Study.module.css';

export default function Reading() {
  const { code } = useParams();
  const { user } = useContext(AuthContext);
  const load = useCallback(() => practiceCards(backendApi, user, code), [user, code]);
  const { data, loading, error, refresh } = useRemote(load);
  return <main className={styles.wrapper} dir="rtl">
    <header className={styles.header}><div><h1 className={styles.sessionTitle}>خواندن کارت‌ها</h1><p className={styles.sessionHint}>خواندن و نمایش پاسخ، مرور ثبت نمی‌کند.</p></div><ButtonLink to="/decks" variant="outline" fullWidth={false}>بازگشت</ButtonLink></header>
    {loading ? <Loader /> : error ? <div role="alert"><p>{errorMessage(error)}</p><Button onClick={refresh}>تلاش دوباره</Button></div> : !data.length ? <p className={styles.completed}>هنوز کارتی برای خواندن وجود ندارد.</p> : <Reader key={code || 'all'} cards={data} />}
  </main>;
}

function Reader({ cards }) {
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const card = cards[index];
  const move = (value) => { setIndex(value); setRevealed(false); };
  return <>
    <p className={styles.counter}>کارت {(index + 1).toLocaleString('fa-IR')} از {cards.length.toLocaleString('fa-IR')}</p>
    <Flashcard identity={card.id} front={card.front} back={card.back} revealed={revealed} />
    <Button variant="outline" onClick={() => setRevealed(!revealed)} aria-expanded={revealed}>{revealed ? 'پنهان‌کردن پاسخ' : 'نمایش پاسخ'}</Button>
    <nav className={styles.actions} aria-label="ناوبری کارت‌ها"><Button variant="outline" disabled={index === 0} onClick={() => move(index - 1)}>کارت قبلی</Button><Button disabled={index + 1 === cards.length} onClick={() => move(index + 1)}>کارت بعدی</Button></nav>
  </>;
}
