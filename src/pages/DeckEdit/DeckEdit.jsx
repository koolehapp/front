import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useApi } from '../../hooks/useApi';
import { useToast } from '../../hooks/useToast';
import Button from '../../components/Button/Button';
import Input from '../../components/Input/Input';
import Loader from '../../components/Loader/Loader';
import {
  removeDeckFromDashboardCache,
  updateDeckCardCountInDashboardCache,
  upsertDeckInDashboardCache,
} from '../../state/dashboardCache';
import styles from './DeckEdit.module.css';

export default function DeckEdit() {
  const { code } = useParams();
  const navigate = useNavigate();
  const { loading, request } = useApi();
  const { showToast } = useToast();

  const [deck, setDeck] = useState(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isPublic, setIsPublic] = useState(false);
  const [front, setFront] = useState('');
  const [back, setBack] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isNew = !code;
  const closeModal = () => navigate('/');

  useEffect(() => {
    if (!isNew) fetchDeck();
    else {
      setTitle('');
      setDescription('');
      setIsPublic(false);
    }
  }, [code, isNew]);

  const fetchDeck = async () => {
    try {
      const data = await request(`/decks/${code}/`);
      setDeck(data);
      setTitle(data.title || '');
      setDescription(data.description || '');
      setIsPublic(data.is_public || false);
    } catch (err) {
      showToast(err.message, 'error');
      navigate('/');
    }
  };

  const handleSubmitDeck = async (e) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      if (!title) {
        showToast('Title is required', 'error');
        return;
      }

      if (isNew) {
        const createdDeck = await request('/decks/', 'POST', { title, description, is_public: isPublic });
        upsertDeckInDashboardCache({
          ...createdDeck,
          code: createdDeck?.code,
          title,
          description,
          is_public: isPublic,
          card_count: createdDeck?.card_count ?? 0,
        });
        showToast('Deck created', 'success');
      } else {
        const updatedDeck = await request(`/decks/${code}/`, 'PUT', { title, description, is_public: isPublic });
        upsertDeckInDashboardCache({
          ...updatedDeck,
          code,
          title,
          description,
          is_public: isPublic,
        });
        showToast('Deck updated', 'success');
      }

      navigate('/');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddCard = async () => {
    if (!front || !back) {
      showToast('Fill both fields', 'error');
      return;
    }

    setSubmitting(true);
    try {
      await request('/flashcards/', 'POST', {
        front,
        back,
        deck: code,
      });
      updateDeckCardCountInDashboardCache(code, 1);
      setFront('');
      setBack('');
      fetchDeck();
      showToast('Card added', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteCard = async (cardId) => {
    if (!confirm('Delete this card?')) return;

    try {
      await request(`/flashcards/${cardId}/`, 'DELETE');
      updateDeckCardCountInDashboardCache(code, -1);
      fetchDeck();
      showToast('Card deleted', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDeleteDeck = async () => {
    if (!confirm('Delete this deck?')) return;

    try {
      await request(`/decks/${code}/`, 'DELETE');
      removeDeckFromDashboardCache(code);
      showToast('Deck deleted', 'success');
      navigate('/');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  if (loading && !isNew && !deck) {
    return (
      <div className={styles.modalOverlay}>
        <div className={styles.modalContent}>
          <Loader />
        </div>
      </div>
    );
  }

  return (
    <div className={styles.modalOverlay} onClick={closeModal}>
      <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
        <div className={styles.header}>
          <h2 className={styles.title}>{isNew ? 'Create Deck' : `Edit ${deck?.title}`}</h2>
          <div className={styles.headerActions}>
            {!isNew && (
              <Button
                className={styles.auto_btn}
                variant="danger"
                size="sm"
                fullWidth={false}
                onClick={handleDeleteDeck}
              >
                Delete deck
              </Button>
            )}
            <button type="button" className={styles.closeBtn} onClick={closeModal}>
              x
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmitDeck}>
          <Input
            id="title"
            placeholder="Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            aria-label="Title"
          />
          <Input
            id="description"
            placeholder="Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            aria-label="Description"
          />
          <div className={styles.publicToggle}>
            <input
              type="checkbox"
              id="isPublic"
              checked={isPublic}
              onChange={(e) => setIsPublic(e.target.checked)}
              aria-label="Public deck"
            />
            <label htmlFor="isPublic">Public deck</label>
          </div>
          <Button type="submit" disabled={submitting} loading={submitting}>
            {submitting ? 'Saving...' : isNew ? 'Create' : 'Update'}
          </Button>
        </form>

        {!isNew && (
          <>
            <div className={styles.addCardSection}>
              <h4 className={styles.sectionTitle}>Add card</h4>
              <Input
                placeholder="Front side"
                value={front}
                onChange={(e) => setFront(e.target.value)}
              />
              <Input
                placeholder="Back side"
                value={back}
                onChange={(e) => setBack(e.target.value)}
              />
              <Button
                variant="secondary"
                onClick={handleAddCard}
                disabled={submitting}
                loading={submitting}
              >
                Add card
              </Button>
            </div>

            <h4>Cards ({deck?.cards?.length || 0})</h4>

            <div className={styles.cardList}>
              {!deck?.cards?.length ? (
                <div className={styles.emptyCards}>No cards yet</div>
              ) : (
                deck.cards.map((card) => (
                  <div key={card.id} className={styles.cardItem}>
                    <div className={styles.cardContent}>
                      <div className={styles.cardFront}>{card.front}</div>
                      <div className={styles.cardBack}>{card.back}</div>
                    </div>
                    <Button
                      variant="danger"
                      size="sm"
                      className={styles.deleteBtn}
                      onClick={() => handleDeleteCard(card.id)}
                    >
                      Delete
                    </Button>
                  </div>
                ))
              )}
            </div>
          </>
        )}

        <Button variant="outline" onClick={closeModal} className={styles.backBtn}>
          Close
        </Button>
      </div>
    </div>
  );
}
