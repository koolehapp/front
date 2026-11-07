import { useState, useEffect, useCallback, useContext } from 'react';
import { useParams, useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { AuthContext } from '../../contexts/auth-context';
import { backendApi } from '../../services/backendApi';
import { useStudy } from '../../hooks/useStudy';
import { rows } from '../../utils/access';
import { practiceCards } from '../../utils/studySession';
import Flashcard from '../../components/Flashcard/Flashcard';
import Button from '../../components/Button/Button';
import Loader from '../../components/Loader/Loader';
import styles from './Study.module.css';

export default function Study() {
    const { code } = useParams();
    const navigate = useNavigate();
    const location = useLocation();
    const [params] = useSearchParams();
    const { user } = useContext(AuthContext);
    const mode = params.get('mode') === 'practice' ? 'practice' : 'due';
    const practice = mode === 'practice';
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [empty, setEmpty] = useState(false);
    const [retry, setRetry] = useState(0);
    const prefetchedCards = location.state?.prefetchedCards;
    const prefetchedDeckCode = location.state?.prefetchedDeckCode ?? null;
    const prefetchedMode = location.state?.prefetchedMode ?? 'due';
    const { currentCard, flipped, progress, isFinished, submitting, toggleFlip, submitReview, reset } = useStudy([], mode);

    useEffect(() => {
        let active = true;
        const load = async () => {
            setLoading(true);
            setError('');
            setEmpty(false);
            try {
                const matches = code ? String(prefetchedDeckCode) === String(code) : prefetchedDeckCode === null;
                const cards = Array.isArray(prefetchedCards) && prefetchedCards.length && matches && prefetchedMode === mode
                    ? prefetchedCards
                    : practice ? await practiceCards(backendApi, user, code)
                        : rows(await (code ? backendApi.study.dueCardsByDeck(code) : backendApi.study.dueCards()));
                if (!active) return;
                reset(cards);
                setEmpty(cards.length === 0);
            } catch {
                if (active) setError('کارت‌ها دریافت نشدند. دوباره تلاش کن.');
            } finally {
                if (active) setLoading(false);
            }
        };
        load();
        return () => { active = false; };
    }, [code, mode, practice, user, prefetchedCards, prefetchedDeckCode, prefetchedMode, reset, retry]);

    const handleKeyDown = useCallback((event) => {
        if (loading || error || empty || isFinished || submitting || event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
        if (event.target.closest?.('button, input, textarea, select, a, [contenteditable="true"]')) return;
        if (event.code === 'Space') {
            event.preventDefault();
            toggleFlip();
        } else if (flipped && (event.key === 'ArrowRight' || event.key === 'k')) {
            event.preventDefault();
            submitReview(true);
        } else if (flipped && (event.key === 'ArrowLeft' || event.key === 'j')) {
            event.preventDefault();
            submitReview(false);
        }
    }, [loading, error, empty, isFinished, submitting, flipped, toggleFlip, submitReview]);

    useEffect(() => {
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [handleKeyDown]);

    return (
        <main className={styles.wrapper} dir="rtl">
            <header className={styles.header}>
                <div><h1 className={styles.sessionTitle}>{practice ? 'تمرین آزاد' : 'مرور امروز'}</h1>
                    <p className={styles.sessionHint}>{practice ? 'پاسخ‌ها برنامهٔ مرور را تغییر نمی‌دهند.' : 'قدم‌به‌قدم، با سرعت خودت مرور کن.'}</p>
                </div>
                <button type="button" className={styles.closeBtn} aria-label="بازگشت به دسته‌های من" onClick={() => navigate('/')}>&times;</button>
            </header>
            {loading ? <Loader /> : error ? <div className={styles.completed}>
                <p role="alert">{error}</p><Button onClick={() => setRetry((value) => value + 1)}>تلاش دوباره</Button>
            </div> : empty || isFinished ? <div className={styles.completed}>
                <h2 className={styles.completedTitle}>{empty ? (practice ? 'هنوز کارتی برای تمرین نداری' : 'کارتی برای مرور باقی نمانده') : (practice ? 'تمرین تمام شد' : 'مرور این جلسه کامل شد')}</h2>
                <p className={styles.completedText}>{practice ? (empty ? 'یک دسته بساز یا دسته‌ای را دنبال کن.' : 'برنامهٔ مرور کارت‌ها بدون تغییر باقی ماند.') : 'هر وقت آماده بودی، دوباره برگرد.'}</p>
                <Button onClick={() => navigate('/')}>بازگشت به دسته‌های من</Button>
            </div> : <>
                <p className={styles.counter} role="status">کارت {(currentCard.index + 1).toLocaleString('fa-IR')} از {currentCard.total.toLocaleString('fa-IR')}</p>
                <div className={styles.progressBar} role="progressbar" aria-label="پیشرفت جلسه" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
                    <div className={styles.fill} style={{ width: `${progress}%` }} />
                </div>
                <Flashcard front={currentCard.front} back={currentCard.back} flipped={flipped} onFlip={toggleFlip} />
                {flipped && <div className={styles.actions}>
                    <Button variant="outline" onClick={() => submitReview(false)} disabled={submitting}>نیاز به تمرین دارم</Button>
                    <Button onClick={() => submitReview(true)} disabled={submitting}>بلد بودم</Button>
                </div>}
                {submitting && <p className={styles.sessionHint} role="status">در حال ثبت پاسخ…</p>}
            </>}
        </main>
    );
}
