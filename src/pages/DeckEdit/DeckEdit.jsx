import { useCallback, useContext, useRef, useState } from 'react';
import { useNavigate, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { AuthContext } from '../../contexts/auth-context';
import { backendApi } from '../../services/backendApi';
import { useRemote } from '../../hooks/useRemote';
import { allPages } from '../../utils/pagination';
import { canEditContent } from '../../utils/access';
import { errorMessage } from '../../utils/errors';
import { setDashboardCache } from '../../state/dashboardCache';
import Button from '../../components/Button/Button';
import ButtonLink from '../../components/Button/ButtonLink';
import Loader from '../../components/Loader/Loader';
import BulkCardEditor from '../../components/BulkCardEditor/BulkCardEditor';
import PublicationActions from '../../components/PublicationActions/PublicationActions';
import Pagination from '../../components/Pagination/Pagination';
import styles from './DeckEdit.module.css';
export default function DeckEdit({ modal = false, onClose }) {
  const { code } = useParams();
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const load = useCallback(async () => {
    if (!code) return { deck: null, cards: [], group: null };
    const deck = await backendApi.decks.retrieve(code);
    const [cards, group] = await Promise.all([
      allPages(backendApi.flashcards.list, { deck: code }),
      deck.group ? backendApi.groups.retrieve(deck.group) : Promise.resolve(null),
    ]);
    return { deck, cards: cards.sort((a, b) => a.position - b.position || a.id - b.id), group };
  }, [code]);
  const { data, loading, error, refresh } = useRemote(load);
  const content = loading ? <main className={styles.loadingPage}><Loader /></main> : error ? <main className="account-panel"><p role="alert">{errorMessage(error)}</p><Button onClick={refresh}>تلاش دوباره</Button><ButtonLink to="/">بازگشت</ButtonLink></main> : <DeckWorkspace key={code || 'new'} initial={data} section={params.get('section')} initialGroup={params.get('group')} editing={pathname.endsWith('/edit') || !code} modal={modal} onClose={onClose} />;
  if (!modal) return content;
  return <div className={styles.modalOverlay} onClick={onClose}><section className={styles.modalRoute} role="dialog" aria-modal="true" aria-label="ساخت دسته" onClick={(event) => event.stopPropagation()}>{content}</section></div>;
}
function DeckWorkspace({ initial, section, initialGroup, editing, modal, onClose }) {
  const { user } = useContext(AuthContext);
  const [deck, setDeck] = useState(initial.deck);
  const [cards, setCards] = useState(initial.cards);
  const group = initial.group;
  const code = deck?.code;
  const isNew = !deck;
  const editable = isNew || canEditContent(deck, user, group);
  const cardsOnly = section === 'cards';
  const detailsOnly = section === 'details';
  const [form, setForm] = useState({ title: deck?.title || '', description: deck?.description || '', visibility: deck?.visibility || (initialGroup ? 'class' : 'personal'), group: deck?.group || initialGroup || '', subject: deck?.subject || '', category_ids: (deck?.categories || []).map((item) => item.id) });
  const [working, setWorking] = useState('');
  const [error, setError] = useState('');
  const [editingCard, setEditingCard] = useState(null);
  const [revealed, setRevealed] = useState({});
  const [page, setPage] = useState(1);
  const lock = useRef(false);
  const editor = useRef(null);
  const navigate = useNavigate();
  const loadOptions = useCallback(() => Promise.all([allPages(backendApi.categories.list), backendApi.groups.list()]), []);
  const { data: options, loading: optionsLoading, error: optionsError, refresh: retryOptions } = useRemote(loadOptions);
  const [categories, groups] = options || [[], []];
  const memberGroups = (Array.isArray(groups) ? groups : groups?.results || []).filter((item) => item.is_member);
  const loadSubjects = useCallback(() => form.group ? allPages(backendApi.subjects.list, { group: form.group }) : Promise.resolve([]), [form.group]);
  const { data: subjects, loading: subjectsLoading, error: subjectsError, refresh: retrySubjects } = useRemote(loadSubjects);
  const perform = async (kind, action) => {
    if (lock.current) throw new Error('درخواست قبلی در حال انجام است.');
    lock.current = true; setWorking(kind); setError('');
    try { return await action(); }
    catch (err) { setError(errorMessage(err)); throw err; }
    finally { lock.current = false; setWorking(''); }
  };
  const save = async (event) => {
    event.preventDefault();
    if (!editable) return;
    if (!form.title.trim()) { setError('عنوان دسته را وارد کنید.'); return; }
    try { await perform('deck', async () => {
      const payload = { title: form.title.trim(), description: form.description, category_ids: form.category_ids };
      if (isNew) Object.assign(payload, { visibility: form.visibility, group: form.visibility === 'class' ? Number(form.group) : null, subject: form.visibility === 'class' && form.subject ? Number(form.subject) : null });
      else if (String(form.subject || '') !== String(deck.subject || '')) payload.subject = form.subject ? Number(form.subject) : null;
      const value = isNew ? await backendApi.decks.create(payload) : await backendApi.decks.partialUpdate(code, payload);
      setDashboardCache(null);
      if (isNew) navigate(`/deck/${value.code}/edit?section=cards`, { replace: true });
      else setDeck(value);
    }); } catch { /* The form displays the error and retains its inputs. */ }
  };
  const refreshCards = async () => { try { await perform('refresh', async () => setCards(await allPages(backendApi.flashcards.list, { deck: code }))); } catch { /* Shown inline. */ } };
  const saveBulk = (newCards) => perform('cards', async () => {
    if (!editable) throw new Error('ثبت کارت مجاز نیست.');
    const created = newCards.length === 1 ? [await backendApi.flashcards.create({ deck: code, ...newCards[0] })] : await backendApi.flashcards.bulkAdd({ deck: code, cards: newCards });
    setCards((current) => [...current, ...created].sort((a, b) => a.position - b.position || a.id - b.id)); setDashboardCache(null);
  });
  const saveCard = (payload) => perform('cards', async () => {
    if (!editable || !editingCard) throw new Error('ویرایش کارت مجاز نیست.');
    const value = await backendApi.flashcards.partialUpdate(editingCard.id, payload);
    setCards((current) => current.map((item) => item.id === value.id ? value : item)); setEditingCard(null); setDashboardCache(null);
  });
  const remove = async (id) => {
    if (!editable || !window.confirm(id ? 'این کارت حذف شود؟' : 'دسته و تمام کارت‌های آن حذف شوند؟')) return;
    try { await perform('delete', async () => {
      if (id) { await backendApi.flashcards.destroy(id); setCards((current) => current.filter((item) => item.id !== id)); if (editingCard?.id === id) setEditingCard(null); setPage(1); }
      else { await backendApi.decks.destroy(code); navigate('/'); }
      setDashboardCache(null);
    }); } catch { /* Shown inline. */ }
  };
  const visibleCards = cards.slice((page - 1) * 20, page * 20);
  return <main className={styles.page} dir="rtl"><div className={cardsOnly ? styles.cardsPanel : styles.modalContent}>
    <header className={styles.header}><h1 className={styles.title}>{isNew ? 'ساخت دسته' : deck.title}</h1>{modal ? <Button variant="outline" size="sm" fullWidth={false} onClick={onClose}>بستن</Button> : <ButtonLink to="/">بازگشت به خانه</ButtonLink>}</header>
    {error && <p role="alert" className={styles.error}>{error}</p>}
    {!isNew && <PublicationActions content={deck} group={group} onChange={setDeck} />}
    {!cardsOnly && editable && editing ? <form className={styles.form} onSubmit={save}><fieldset disabled={Boolean(working)}>
      <label>عنوان<input required maxLength={200} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></label>
      <label>توضیحات<textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
      <label>مقصد دسته<select disabled={!isNew} value={form.visibility} onChange={(e) => setForm({ ...form, visibility: e.target.value, group: '', subject: '' })}><option value="personal">شخصی</option><option value="class">کلاسی</option><option value="public">عمومی</option></select></label>
      {form.visibility === 'class' && <>
        <label>کلاس<select required disabled={!isNew || optionsLoading || Boolean(optionsError)} value={form.group} onChange={(e) => setForm({ ...form, group: e.target.value, subject: '' })}><option value="">انتخاب کلاس</option>{memberGroups.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label>درس<select disabled={!form.group || subjectsLoading || Boolean(subjectsError)} value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })}><option value="">بدون درس</option>{(subjects || []).filter((item) => !item.is_archived || String(item.id) === String(form.subject)).map((item) => <option key={item.id} value={item.id}>{item.name}{item.is_archived ? ' (بایگانی)' : ''}</option>)}</select></label>
        {subjectsError && <p role="alert">{errorMessage(subjectsError)}<button type="button" onClick={retrySubjects}>تلاش دوباره</button></p>}
      </>}
      <fieldset className={styles.categories}><legend>برچسب‌های موضوعی</legend>{optionsLoading ? <p role="status">دریافت گزینه‌ها…</p> : optionsError ? <p role="alert">{errorMessage(optionsError)}<button type="button" onClick={retryOptions}>تلاش دوباره</button></p> : categories.map((item) => <label className={styles.check} key={item.id}><input type="checkbox" checked={form.category_ids.includes(item.id)} onChange={(e) => setForm({ ...form, category_ids: e.target.checked ? [...form.category_ids, item.id] : form.category_ids.filter((id) => id !== item.id) })} />{item.name}</label>)}</fieldset>
      <Button type="submit" loading={working === 'deck'} disabled={isNew && form.visibility === 'class' && (optionsLoading || Boolean(optionsError) || !form.group)}>ذخیره و ادامه</Button>
    </fieldset></form> : !cardsOnly && <p className="plain-text">{deck?.description}</p>}
    {!isNew && !detailsOnly && <div className={editable && editing ? styles.cardsWorkspace : undefined}>
      {editable && editing && <section ref={editor} className={styles.addCardSection}><BulkCardEditor deckCode={code} username={user.username} existingCards={cards} disabled={Boolean(working)} saving={working === 'cards'} onSave={saveBulk} onUpdate={saveCard} editingCard={editingCard} onEditChange={(field, value) => setEditingCard((current) => ({ ...current, [field]: value }))} onCancelEdit={() => setEditingCard(null)} footerAction={!editingCard && <Button type="button" variant="danger" disabled={Boolean(working)} onClick={() => remove()}>حذف دسته</Button>} /></section>}
      <section className={styles.existingCards}><div className={styles.listHeader}><h2>کارت‌ها ({cards.length.toLocaleString('fa-IR')})</h2><Button fullWidth={false} size="sm" variant="outline" loading={working === 'refresh'} disabled={Boolean(working)} onClick={refreshCards}>به‌روزرسانی</Button></div>
        {!cards.length && <p className={styles.emptyCards}>هنوز کارتی اضافه نشده است.</p>}
        {visibleCards.map((item) => <article key={item.id} className={styles.cardItem}><div className={styles.cardContent}><p className={styles.cardFront}>{item.front}</p>
          <button type="button" className={styles.answerToggle} aria-expanded={Boolean(revealed[item.id])} onClick={() => setRevealed((current) => ({ ...current, [item.id]: !current[item.id] }))}>{revealed[item.id] ? 'پنهان‌کردن پاسخ' : 'نمایش پاسخ'}</button>{revealed[item.id] && <p>{item.back}</p>}
        </div>{editable && editing && <div className={styles.cardActions}><Button fullWidth={false} size="sm" variant="outline" disabled={Boolean(working)} onClick={() => { setEditingCard(item); editor.current?.scrollIntoView({ block: 'start' }); requestAnimationFrame(() => editor.current?.querySelector('textarea')?.focus()); }}>ویرایش</Button><Button fullWidth={false} size="sm" variant="danger" disabled={Boolean(working)} onClick={() => remove(item.id)}>حذف</Button></div>}</article>)}
        <Pagination page={page} data={{ count: cards.length, previous: page > 1, next: page * 20 < cards.length }} onChange={setPage} disabled={Boolean(working)} />
      </section>
    </div>}
    {!isNew && editable && !editing && <ButtonLink to={`/deck/${code}/edit`}>ویرایش دسته و کارت‌ها</ButtonLink>}
  </div></main>;
}
