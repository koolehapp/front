import { useState, useEffect, useContext, useRef } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { AuthContext } from '../../contexts/AuthContext';
import { backendApi } from '../../services/backendApi';
import { useToast } from '../../hooks/useToast';
import { isDeckOwner, rows } from '../../utils/access';
import Button from '../../components/Button/Button';
import Loader from '../../components/Loader/Loader';
import BulkCardEditor from '../../components/BulkCardEditor/BulkCardEditor';
import { getDashboardCache, removeDeckFromDashboardCache, upsertDeckInDashboardCache } from '../../state/dashboardCache';
import styles from './DeckEdit.module.css';

export default function DeckEdit() {
  const { code } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const section = searchParams.get('section');
  const detailsOnly = section === 'details';
  const cardsOnly = section === 'cards';
  const { user } = useContext(AuthContext);
  const { showToast } = useToast();
  const cachedDeck = detailsOnly && code
    ? getDashboardCache()?.decks.find((item) => String(item?.code) === String(code)) || null
    : null;
  const [deck, setDeck] = useState(cachedDeck);
  const [categories, setCategories] = useState([]);
  const [categoryError, setCategoryError] = useState('');
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [form, setForm] = useState({
    title: cachedDeck?.title || '',
    description: cachedDeck?.description || '',
    is_public: Boolean(cachedDeck?.is_public),
    category_ids: (cachedDeck?.categories || []).map((item) => item.id),
  });
  const [card, setCard] = useState({ front: '', back: '' });
  const [editingCard, setEditingCard] = useState(null);
  const [revealedAnswers, setRevealedAnswers] = useState({});
  const [loading, setLoading] = useState(Boolean(code) && !cachedDeck);
  const [working, setWorking] = useState('');
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [categoryAttempt, setCategoryAttempt] = useState(0);
  const cardEditor = useRef(null);
  const isNew = !code;
  const owned = isNew || isDeckOwner(deck, user);

  useEffect(() => {
    if (cardsOnly && deck && owned) cardEditor.current?.scrollIntoView({ block: 'start' });
  }, [cardsOnly, deck, owned]);

  useEffect(() => {
    let active = true;
    // Reset state when loading a different deck from the API.
    const fromCache = detailsOnly && code
      ? getDashboardCache()?.decks.find((item) => String(item?.code) === String(code)) || null
      : null;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(Boolean(code) && !fromCache);
    setDeck(fromCache);
    setError('');
    setCard({ front: '', back: '' });
    setEditingCard(null);
    setForm({ title: '', description: '', is_public: false, category_ids: [] });
    if (fromCache) {
      setForm({ title: fromCache.title || '', description: fromCache.description || '', is_public: Boolean(fromCache.is_public), category_ids: (fromCache.categories || []).map((item) => item.id) });
    } else if (code) backendApi.decks.retrieve(code).then((data) => {
      if (!active) return;
      setDeck(data);
      setForm({ title: data.title, description: data.description, is_public: data.is_public, category_ids: (data.categories || []).map((item) => item.id) });
      upsertDeckInDashboardCache(data);
    }).catch((err) => { if (active) setError(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [code, attempt, detailsOnly]);

  useEffect(() => {
    let active = true;
    backendApi.categories.list().then((data) => {
      if (active) { setCategories(rows(data)); setCategoryError(''); }
    }).catch((err) => { if (active) setCategoryError(err.message); })
      .finally(() => { if (active) setCategoriesLoading(false); });
    return () => { active = false; };
  }, [categoryAttempt]);

  const saveDeck = async (event) => {
    event.preventDefault();
    if (!owned) return;
    if (!form.title.trim()) { showToast('عنوان دسته را وارد کنید', 'error'); return; }
    setWorking('deck');
    setError('');
    try {
      const payload = { ...form, title: form.title.trim() };
      const data = isNew ? await backendApi.decks.create(payload) : await backendApi.decks.partialUpdate(code, payload);
      upsertDeckInDashboardCache(data);
      showToast(isNew ? 'دسته ساخته شد؛ حالا کارت‌ها را اضافه کنید' : 'مشخصات دسته ذخیره شد', 'success');
      if (isNew) navigate(`/deck/${data.code}/edit`, { replace: true });
      else setDeck((current) => ({ ...current, ...data }));
    } catch (err) { setError(err.message); showToast(err.message, 'error'); }
    finally { setWorking(''); }
  };

  const saveEditedCard = async (payload) => {
    if (!owned || working || !editingCard) throw new Error('ویرایش کارت مجاز نیست.');
    setWorking('card');
    try {
      const data = await backendApi.flashcards.partialUpdate(editingCard, payload);
      const cards = deck.cards.map((item) => item.id === editingCard ? data : item);
      const nextDeck = { ...deck, cards, card_count: cards.length };
      setDeck(nextDeck);
      upsertDeckInDashboardCache(nextDeck);
      setEditingCard(null);
      setCard({ front: '', back: '' });
      showToast('کارت ذخیره شد', 'success');
    } finally { setWorking(''); }
  };

  const saveBulkCards = async (cards) => {
    if (!owned || working) throw new Error('ثبت کارت در حال حاضر مجاز نیست.');
    setWorking('bulk');
    setError('');
    try {
      const created = cards.length === 1
        ? [await backendApi.flashcards.create({ deck: code, ...cards[0] })]
        : await backendApi.flashcards.bulkAdd({ deck: code, cards });
      const nextCards = [...(deck.cards || []), ...created];
      const nextDeck = { ...deck, cards: nextCards, card_count: nextCards.length };
      setDeck(nextDeck);
      upsertDeckInDashboardCache(nextDeck);
      showToast(`${created.length.toLocaleString('fa-IR')} کارت اضافه شد`, 'success');
    } finally { setWorking(''); }
  };

  const refreshCards = async () => {
    if (working) return;
    setWorking('refresh');
    setError('');
    try {
      const data = await backendApi.decks.retrieve(code);
      setDeck(data);
      upsertDeckInDashboardCache(data);
      showToast('فهرست کارت‌ها به‌روز شد', 'success');
    } catch (err) { setError(err.message); }
    finally { setWorking(''); }
  };

  const deleteCard = async (id) => {
    if (!owned || !window.confirm('این کارت حذف شود؟')) return;
    setWorking(`delete-${id}`);
    setError('');
    try {
      await backendApi.flashcards.destroy(id);
      const cards = deck.cards.filter((item) => item.id !== id);
      const nextDeck = { ...deck, cards, card_count: cards.length };
      setDeck(nextDeck);
      upsertDeckInDashboardCache(nextDeck);
      if (editingCard === id) { setEditingCard(null); setCard({ front: '', back: '' }); }
    } catch (err) { setError(err.message); showToast(err.message, 'error'); }
    finally { setWorking(''); }
  };

  const deleteDeck = async () => {
    if (!owned || !window.confirm('دسته و تمام کارت‌های آن حذف شوند؟')) return;
    setWorking('delete');
    setError('');
    try {
      await backendApi.decks.destroy(code);
      removeDeckFromDashboardCache(code);
      navigate('/');
    } catch (err) { setError(err.message); showToast(err.message, 'error'); }
    finally { setWorking(''); }
  };

  if (loading) {
    return (
      <main className={styles.loadingPage} dir="rtl">
        <div className={styles.loadingMessage} role="status" aria-live="polite">
          <Loader />
          <p>در حال دریافت اطلاعات دسته…</p>
        </div>
      </main>
    );
  }

  return (
    <main className={styles.page} dir="rtl">
      <div className={cardsOnly ? styles.cardsPanel : styles.modalContent}>
        <header className={`${styles.header} ${cardsOnly ? styles.cardsHeader : ''}`}>
          <h1 className={styles.title}>{isNew ? 'ساخت دسته' : detailsOnly ? 'ویرایش دسته' : cardsOnly ? 'افزودن کارت' : owned ? 'مدیریت دسته و کارت‌ها' : deck?.title || 'مشاهده دسته'}</h1>
          {cardsOnly && <span className={styles.deckName}>{deck?.title}</span>}
          <Button variant="outline" fullWidth={false} disabled={Boolean(working)} onClick={() => navigate('/')}>بازگشت</Button>
        </header>
        {owned && !detailsOnly && !cardsOnly && <p>{isNew ? 'مرحلهٔ ۱: مشخصات دسته' : 'مرحلهٔ ۲: مشخصات و کارت‌ها'}</p>}
        <>
          {error && <div role="alert" className={styles.error}>{error}{!deck && !isNew && <Button onClick={() => setAttempt((value) => value + 1)}>تلاش دوباره</Button>}</div>}
          {(isNew || deck) && <>
            {owned && !cardsOnly ? <form onSubmit={saveDeck} className={styles.form}>
              <fieldset disabled={Boolean(working)}>
                <label>عنوان<input value={form.title} maxLength={200} required onChange={(e) => setForm({ ...form, title: e.target.value })} /></label>
                <label>توضیحات<textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
                <label className={styles.check}><input type="checkbox" checked={form.is_public} onChange={(e) => setForm({ ...form, is_public: e.target.checked })} />دسته عمومی (قابل‌کشف برای دیگران)</label>
                <fieldset className={styles.categories}>
                  <legend>دسته‌بندی‌ها</legend>
                  {categoriesLoading ? <p role="status">در حال دریافت دسته‌بندی‌ها...</p> : categoryError ? <p role="alert">دریافت دسته‌بندی‌ها ناموفق بود: {categoryError} <button type="button" onClick={() => { setCategoriesLoading(true); setCategoryAttempt((value) => value + 1); }}>تلاش دوباره</button></p> : categories.length ? categories.map((category) => (
                    <label key={category.id} className={styles.check}><input type="checkbox" checked={form.category_ids.includes(category.id)} onChange={(e) => setForm({ ...form, category_ids: e.target.checked ? [...form.category_ids, category.id] : form.category_ids.filter((id) => id !== category.id) })} />{category.name}</label>
                  )) : <p>دسته‌بندی‌ای موجود نیست.</p>}
                </fieldset>
                <Button type="submit" loading={working === 'deck'}>{isNew ? 'ساخت دسته و ادامه به کارت‌ها' : 'ذخیره مشخصات'}</Button>
              </fieldset>
            </form> : !cardsOnly && deck.description && <p>{deck.description}</p>}
            {!isNew && !detailsOnly && <>
              <div className={cardsOnly && owned ? styles.cardsWorkspace : undefined}>
              {owned && <section ref={cardEditor} className={cardsOnly ? styles.cardsOnly : styles.addCardSection}>
                <BulkCardEditor
                  key={`${user?.username}:${code}`}
                  deckCode={code} username={user?.username} existingCards={deck.cards || []}
                  disabled={Boolean(working)} saving={working === 'bulk' || working === 'card'}
                  onSave={saveBulkCards} onUpdate={saveEditedCard}
                  editingCard={editingCard ? { id: editingCard, ...card } : null}
                  onEditChange={(field, value) => setCard((current) => ({ ...current, [field]: value }))}
                  onCancelEdit={() => { setEditingCard(null); setCard({ front: '', back: '' }); }}
                  footerAction={!editingCard && <Button type="button" variant="danger" disabled={Boolean(working)} loading={working === 'delete'} onClick={deleteDeck}>حذف دسته</Button>}
                />
              </section>}
              <section className={styles.existingCards} aria-label="کارت‌های قبلی">
              <div className={styles.listHeader}>
                <h2>کارت‌ها ({deck.cards?.length || 0})</h2>
                <button type="button" className={`${styles.refreshButton} ${working === 'refresh' ? styles.refreshing : ''}`} aria-label="به‌روزرسانی فهرست کارت‌ها" title="به‌روزرسانی فهرست کارت‌ها" disabled={Boolean(working)} onClick={refreshCards}>
                  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M20 7v5h-5M4 17v-5h5" /><path d="M5.5 9a7 7 0 0 1 11.8-2L20 12M4 12l2.7 5a7 7 0 0 0 11.8-2" /></svg>
                </button>
              </div>
              <div className={styles.cardList} tabIndex={cardsOnly ? 0 : undefined} aria-label={cardsOnly ? 'فهرست کارت‌های قبلی' : undefined}>
                {!deck.cards?.length && <p className={styles.emptyCards}>هنوز کارتی اضافه نشده است.</p>}
                {deck.cards?.map((item) => <article key={item.id} className={styles.cardItem}>
                  <div className={styles.compactCardContent}>
                    <span className={styles.cardQuestion} title={item.front}>{item.front}</span>
                    <button
                      type="button"
                      className={`${styles.answerToggle} ${revealedAnswers[item.id] ? styles.answerRevealed : ''}`}
                      aria-label={revealedAnswers[item.id] ? `پاسخ: ${item.back}؛ برای پنهان کردن کلیک کنید` : 'نمایش پاسخ'}
                      aria-pressed={Boolean(revealedAnswers[item.id])}
                      title={revealedAnswers[item.id] ? item.back : 'نمایش پاسخ'}
                      onClick={() => setRevealedAnswers((current) => ({ ...current, [item.id]: !current[item.id] }))}
                    >{revealedAnswers[item.id] ? item.back : 'نمایش پاسخ'}</button>
                  </div>
                  {owned && <div className={styles.cardActions}>
                    <Button className={styles.cardIconButton} fullWidth={false} variant="outline" size="sm" aria-label="ویرایش کارت" title="ویرایش کارت" disabled={Boolean(working)} onClick={() => { setEditingCard(item.id); setCard({ front: item.front, back: item.back }); cardEditor.current?.scrollIntoView({ block: 'start' }); requestAnimationFrame(() => cardEditor.current?.querySelector('textarea')?.focus({ preventScroll: true })); }}>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m16 3 5 5-12 12-6 1 1-6Z" /><path d="m14 5 5 5" /></svg>
                    </Button>
                    <Button className={styles.cardIconButton} fullWidth={false} variant="danger" size="sm" aria-label="حذف کارت" title="حذف کارت" disabled={Boolean(working)} loading={working === `delete-${item.id}`} onClick={() => deleteCard(item.id)}>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7" /></svg>
                    </Button>
                  </div>}
                </article>)}
              </div>
              </section>
              </div>
            </>}
          </>}
        </>
      </div>
    </main>
  );
}
