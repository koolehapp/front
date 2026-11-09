import { useEffect } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { useStudy } from '../../hooks/useStudy';
import { ratings } from '../../utils/studySession';
import Flashcard from '../../components/Flashcard/Flashcard';
import Button from '../../components/Button/Button';
import ButtonLink from '../../components/Button/ButtonLink';
import Loader from '../../components/Loader/Loader';
import Reading from './Reading';
import styles from './Study.module.css';

export default function Study() {
  const { code } = useParams();
  const [params] = useSearchParams();
  return params.get('mode') === 'practice' ? <Reading /> : <ReviewSession key={code || 'all'} code={code} />;
}

function ReviewSession({ code }) {
  const { card, phase, failure, notice, answer, reviewed, cards, index, reveal, submitReview, refresh } = useStudy(code);
  const revealed = phase === 'revealed' || phase === 'submitting';
  const locked = phase === 'revealing' || phase === 'submitting';
  const failedReview = failure?.action === 'review';

  useEffect(() => {
    const handleKey = (event) => {
      if (event.repeat || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.target.closest?.('button, input, textarea, select, a, [contenteditable]')) return;
      if (event.code === 'Space' && phase === 'question') { event.preventDefault(); reveal(); }
      const rating = ratings[Number(event.key) - 1];
      if (rating && phase === 'revealed' && !failedReview) { event.preventDefault(); submitReview(rating.value); }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [phase, failedReview, reveal, submitReview]);

  return <main className={styles.wrapper} dir="rtl">
    <header className={styles.header}><div><h1 className={styles.sessionTitle}>{code ? 'مرور دسته' : 'مرور امروز'}</h1><p className={styles.sessionHint}>ابتدا سؤال را بخوان، سپس پاسخ را ببین و یادآوری خودت را ارزیابی کن.</p></div><ButtonLink to="/" variant="outline" fullWidth={false}>بازگشت</ButtonLink></header>
    {notice && <p role="status" className={styles.notice}>{notice}</p>}
    {phase === 'loading' ? <div role="status"><Loader /><p>در حال دریافت صف مرور…</p></div> : phase === 'error' ? <div className={styles.completed}><p role="alert">{failure.message}</p><Button onClick={refresh}>دریافت دوبارهٔ صف</Button></div> : phase === 'empty' ? <div className={styles.completed}>
      <h2>{reviewed ? 'مرور این جلسه کامل شد' : 'کارتی برای مرور باقی نمانده'}</h2>
      <p>{reviewed.toLocaleString('fa-IR')} مرور در این جلسه ثبت شد.</p><p>کارت‌های جدید تابع سقف روزانه و دسته‌های فعال هستند.</p><ButtonLink to="/decks">انتخاب دسته</ButtonLink><Button variant="outline" onClick={refresh}>بررسی دوباره</Button>
    </div> : card && <>
      <p className={styles.counter} role="status">کارت {(index + 1).toLocaleString('fa-IR')} از {cards.length.toLocaleString('fa-IR')} در این نوبت · {reviewed.toLocaleString('fa-IR')} مرور ثبت‌شده</p>
      <div className={styles.progressBar} role="progressbar" aria-label="پیشرفت نوبت" aria-valuemin={0} aria-valuemax={cards.length} aria-valuenow={index}><div className={styles.fill} style={{ width: `${index / cards.length * 100}%` }} /></div>
      <Flashcard identity={card.turn_id} front={card.front} back={answer} revealed={revealed} />
      {!revealed && <Button onClick={reveal} loading={phase === 'revealing'}>نمایش پاسخ</Button>}
      {revealed && <div className={styles.actions} aria-label="ارزیابی یادآوری">{ratings.map((rating, ratingIndex) => <Button key={rating.value} variant={rating.value === 'good' ? 'primary' : 'outline'} disabled={locked} onClick={() => submitReview(rating.value)}><span>{rating.label}</span><kbd aria-hidden="true">{ratingIndex + 1}</kbd></Button>)}</div>}
      {locked && <p role="status">{phase === 'submitting' ? 'در حال ثبت ارزیابی…' : 'در حال دریافت پاسخ…'}</p>}
      {failure && <div className={styles.notice} role="alert"><p>{failure.message}</p>{failedReview && <><p>ارزیابی انتخاب‌شده حفظ شده است؛ تلاش دوباره همان درخواست را تکرار می‌کند.</p><Button onClick={() => submitReview()}>تلاش دوباره برای ثبت</Button></>}</div>}
      <p className={styles.sessionHint}>Space: نمایش پاسخ · 1 تا 4: ارزیابی پس از دیدن پاسخ</p>
    </>}
  </main>;
}
