import { useState, useEffect, useContext } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AuthContext } from '../../contexts/AuthContext';
import { backendApi } from '../../services/backendApi';
import { isDeckOwner, rows } from '../../utils/access';
import Button from '../../components/Button/Button';
import DeckCard from '../../components/DeckCard/DeckCard';
import Loader from '../../components/Loader/Loader';
import styles from './DashboardHome.module.css';
import ReviewPanel from '../../components/ReviewPanel/ReviewPanel';
import { getDashboardCache, setDashboardCache } from '../../state/dashboardCache';

export default function DashboardHome() {
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const mode = params.get('view') === 'discover' ? 'discover' : 'mine';
  const search = params.get('search') || '';
  const category = mode === 'discover' ? params.get('category') || '' : '';
  const deckQueryKey = JSON.stringify([search, category]);
  const cachedDashboard = getDashboardCache();
  const hasCachedDecks = cachedDashboard?.deckQueryKey === deckQueryKey;
  const [decks, setDecks] = useState(() => hasCachedDecks ? cachedDashboard.decks : []);
  const [loading, setLoading] = useState(!hasCachedDecks);
  const [error, setError] = useState('');
  const [reviewRefresh, setReviewRefresh] = useState(0);
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    let active = true;
    const cached = getDashboardCache();
    if (refresh === 0 && cached?.deckQueryKey === deckQueryKey) {
      // Synchronize a previously cached query when the search or view changes.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDecks(cached.decks);
      setLoading(false);
      setError('');
      return () => { active = false; };
    }
    // Loading is reset when the external API query changes.
    setLoading(true);
    setError('');
    const request = category
      ? Promise.all([backendApi.categories.decks(category), backendApi.decks.list({ search: search })]).then(([related, searched]) => {
        const codes = new Set(rows(related).map((deck) => deck.code));
        return rows(searched).filter((deck) => codes.has(deck.code));
      }) : backendApi.decks.list({ search: search });
    request.then((data) => {
      if (!active) return;
      const nextDecks = rows(data);
      setDecks(nextDecks);
      setDashboardCache({ ...(getDashboardCache() || {}), decks: nextDecks, deckQueryKey });
    })
      .catch((err) => { if (active) { setError(err.message); setDecks([]); } })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [search, category, deckQueryKey, refresh]);
  const visibleDecks = decks.filter((deck) => mode === 'mine' ? isDeckOwner(deck, user) || deck.is_following : deck.is_public);

  return (
    <div className={styles.container}>
      {mode === 'mine' && <ReviewPanel user={user} refreshKey={reviewRefresh} />}
      <button type="button" className={styles.createDeck} aria-label="ساخت دسته" title="ساخت دسته" onClick={() => navigate('/deck/new')}>
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M12 5v14M5 12h14" />
        </svg>
      </button>
      {loading ? <Loader /> : error ? <div role="alert" className={styles.emptyState}>{error}<Button onClick={() => setRefresh((value) => value + 1)}>تلاش دوباره</Button></div> : <>
        {!visibleDecks.length ? <div className={styles.emptyState}>{mode === 'mine' ? 'دسته‌ای پیدا نشد. دسته بسازید یا از بخش دسته‌های عمومی، دسته‌ای را دنبال کنید.' : 'دسته عمومی با این مشخصات پیدا نشد.'}</div> : <div className={styles.deckGrid}>{visibleDecks.map((deck) => <DeckCard key={deck.code} deck={deck} onToggleFollow={(code, isFollowing) => {
          setReviewRefresh((value) => value + 1);
          setDecks((current) => {
          const next = current.map((item) => item.code === code ? { ...item, is_following: isFollowing } : item);
          setDashboardCache({ ...(getDashboardCache() || {}), decks: next, deckQueryKey });
          return next;
          });
        }} />)}</div>}
      </>}
    </div>
  );
}
