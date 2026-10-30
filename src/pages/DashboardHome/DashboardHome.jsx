import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { backendApi } from '../../services/backendApi';
import { useToast } from '../../hooks/useToast';
import Button from '../../components/Button/Button';
import DeckCard from '../../components/DeckCard/DeckCard';
import Loader from '../../components/Loader/Loader';
import styles from './DashboardHome.module.css';

export default function DashboardHome() {
  const [decks, setDecks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dueCount, setDueCount] = useState(0);
  const [reviewLoading, setReviewLoading] = useState(false);
  const { showToast } = useToast();
  const navigate = useNavigate();

  const fetchDecks = useCallback(async () => {
    try {
      const data = await backendApi.decks.list();
      setDecks(Array.isArray(data) ? data : data?.results || []);
      // دریافت تعداد کارت‌های امروز (از یک endpoint مجزا یا محاسبه از روی دک‌ها)
      const cards = await backendApi.study.dueCards();
      setDueCount(cards?.length || 0);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchDecks();
  }, [fetchDecks]);

  const handleReviewAll = async () => {
    if (dueCount === 0) {
      showToast('کارتی برای مرور وجود ندارد', 'info');
      return;
    }
    setReviewLoading(true);
    try {
      const cards = await backendApi.study.dueCards();
      navigate('/study', { state: { prefetchedCards: cards, prefetchedDeckCode: null } });
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setReviewLoading(false);
    }
  };

  if (loading) return <Loader />;

  return (
    <div className={styles.container}>
      {/* نوار باریک مرور امروز */}
      {dueCount > 0 && (
        <div className={styles.reviewBar}>
          <div className={styles.reviewBarContent}>
            <span className={styles.reviewIcon}>📚</span>
            <span className={styles.reviewText}>
              امروز <strong>{dueCount}</strong> کارت برای مرور داری
            </span>
            <Button
              size="sm"
              variant="primary"
              fullWidth={false}
              onClick={handleReviewAll}
              loading={reviewLoading}
              className={styles.reviewBarBtn}
            >
              مرور کن
            </Button>
          </div>
        </div>
      )}

      <div className={styles.deckHeader}>
        <h3>دسته کارت‌های من</h3>
        <span className={styles.count}>{decks.length} دسته</span>
      </div>

      {decks.length === 0 ? (
        <div className={styles.emptyState}>هیچ دسته‌ای نیست. اولین دسته رو بساز!</div>
      ) : (
        <div className={styles.deckGrid}>
          {decks.map(deck => (
            <DeckCard key={deck.code} deck={deck} onToggleFollow={fetchDecks} />
          ))}
        </div>
      )}
    </div>
  );
}
