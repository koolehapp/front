import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApi } from '../../hooks/useApi';
import { useToast } from '../../hooks/useToast';
import Button from '../Button/Button';
import styles from './DeckCard.module.css';

export default function DeckCard({ deck, onToggleFollow }) {
  const [isFollowing, setIsFollowing] = useState(deck.is_following);
  const [loading, setLoading] = useState(false);
  const [navLoading, setNavLoading] = useState('');
  const navigate = useNavigate();
  const { request, backendApi } = useApi();
  const { showToast } = useToast();

  const handleToggleFollow = async () => {
    setLoading(true);
    try {
      await request(`/decks/${deck.code}/toggle_follow/`, 'POST');
      setIsFollowing(!isFollowing);
      showToast('وضعیت تغییر کرد', 'success');
      if (onToggleFollow) onToggleFollow(deck.code, !isFollowing);
    } catch (error) {
      showToast(error.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = () => {
    setNavLoading('edit');
    requestAnimationFrame(() => {
      navigate(`/deck/${deck.code}/edit`);
    });
  };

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
        <span className={styles.badge}>{deck.card_count} کارت</span>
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
          onClick={handleEdit}
          loading={navLoading === 'edit'}
        >
          ویرایش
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
