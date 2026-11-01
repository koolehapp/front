import { useState, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApi } from '../../hooks/useApi';
import { useToast } from '../../hooks/useToast';
import Button from '../Button/Button';
import { AuthContext } from '../../contexts/AuthContext';
import { isDeckOwner } from '../../utils/access';
import styles from './DeckCard.module.css';

export default function DeckCard({ deck, onToggleFollow }) {
  const { user } = useContext(AuthContext);
  const isFollowing = deck.is_following;
  const [loading, setLoading] = useState(false);
  const [navLoading, setNavLoading] = useState('');
  const navigate = useNavigate();
  const { request, backendApi } = useApi();
  const { showToast } = useToast();

  const handleToggleFollow = async () => {
    setLoading(true);
    try {
      const result = await request(`/decks/${deck.code}/toggle_follow/`, 'POST');
      showToast('وضعیت تغییر کرد', 'success');
      if (onToggleFollow) onToggleFollow(deck.code, result.is_following);
    } catch (error) {
      showToast(error.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const owned = isDeckOwner(deck, user);
  const handleEdit = () => navigate(owned ? `/deck/${deck.code}/edit?section=details` : `/deck/${deck.code}`);
  const handleAddCard = () => navigate(`/deck/${deck.code}/edit?section=cards`);

  const handleReview = async () => {
    setNavLoading('review');
    try {
      const cards = await backendApi.study.dueCardsByDeck(deck.code);
      if (!cards || cards.length === 0) {
        showToast('کارتی برای مرور وجود ندارد', 'info');
        setNavLoading('');
        return;
      }

      navigate(`/study/${deck.code}`, {
        state: {
          prefetchedCards: cards,
          prefetchedDeckCode: String(deck.code),
        },
      });
    } catch (error) {
      showToast(error.message, 'error');
      setNavLoading('');
    }
  };

  return (
    <div className={styles.card}>
      <div className={styles.header}>
        <div>
          <h3 className={styles.title}>{deck.title}</h3>
          <div className={styles.creator}>توسط {deck.creator || 'ناشناس'}</div>
        </div>
        <div className={styles.deckTools}>
          {owned && <button type="button" className={styles.pencil} onClick={handleEdit} aria-label="ویرایش دسته" title="ویرایش دسته">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/></svg>
          </button>}
          <span className={styles.badge}>{deck.card_count} کارت</span>
        </div>
      </div>

      <p className={styles.description}>{deck.description || ''}</p>

      <div className={styles.actions}>
        <Button
          variant={isFollowing ? 'outline' : 'primary'}
          size="sm"
          className={styles.learn}
          onClick={handleToggleFollow}
          loading={loading}
          loadingType="button"
        >
          {isFollowing ? 'لغو یادگیری' : 'شروع یادگیری'}
        </Button>
        <Button
          className={styles.edit_btn}
          variant="outline"
          size="sm"
          onClick={owned ? handleAddCard : handleEdit}
        >
          {owned ? 'افزودن کارت' : 'مشاهده کارت‌ها'}
        </Button>
      </div>

      <Button
        variant="warning"
        size="sm"
        fullWidth
        onClick={handleReview}
        className={styles.reviewBtn}
        loading={navLoading === 'review'}
      >
        مرور این دسته 💪
      </Button>
    </div>
  );
}
