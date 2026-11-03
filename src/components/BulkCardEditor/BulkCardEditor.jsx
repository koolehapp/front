import { useEffect, useId, useRef, useState } from 'react';
import Button from '../Button/Button';
import { appendPastedCards, getPastedCards, inspectBulkCards, MAX_BULK_CARDS } from '../../utils/bulkCards';
import styles from './BulkCardEditor.module.css';

const emptyCard = () => ({ id: crypto.randomUUID(), front: '', back: '' });
const errorText = (value) => {
  if (Array.isArray(value)) return value.map(errorText).filter(Boolean).join('، ');
  if (value && typeof value === 'object') return Object.entries(value).map(([key, detail]) => `${({ front: 'روی کارت', back: 'پشت کارت', non_field_errors: 'کارت' })[key] || key}: ${errorText(detail)}`).join('؛ ');
  return typeof value === 'string' ? value : '';
};
function readDraft(key) {
  try {
    const draft = JSON.parse(sessionStorage.getItem(key));
    if (draft && Array.isArray(draft.cards) && draft.cards.length <= MAX_BULK_CARDS && draft.cards.every((card) => typeof card.front === 'string' && typeof card.back === 'string')) {
      return draft.cards.length ? draft.cards.map((card) => ({ ...card, id: crypto.randomUUID() })) : [emptyCard()];
    }
  } catch { /* Storage may be unavailable. */ }
  return [emptyCard()];
}

export default function BulkCardEditor({ deckCode, username, existingCards, disabled, saving, onSave, editingCard, onEditChange, onCancelEdit, onUpdate, footerAction }) {
  const draftKey = `bulk-cards:${username}:${deckCode}`;
  const [cards, setCards] = useState(() => readDraft(draftKey));
  const [error, setError] = useState('');
  const [serverRows, setServerRows] = useState(null);
  const [validated, setValidated] = useState(false);
  const [result, setResult] = useState('');
  const [storageFailed, setStorageFailed] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const helpDialog = useRef(null);
  const editor = useRef(null);
  const prefix = useId();
  const activeCards = editingCard ? [editingCard] : cards;
  const checks = inspectBulkCards(activeCards, existingCards.filter((card) => card.id !== editingCard?.id));
  const invalidCount = checks.filter((check) => check.front || check.back).length;
  const duplicateCount = checks.filter((check) => check.duplicate).length;
  const dirty = cards.some((card) => card.front || card.back);

  useEffect(() => {
    // Switching the selected saved card starts a fresh validation context.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setValidated(false);
    setError('');
    setServerRows(null);
    setResult('');
  }, [editingCard?.id]);

  useEffect(() => {
    const dialog = helpDialog.current;
    if (!dialog) return;
    if (helpOpen && !dialog.open) dialog.showModal();
    else if (!helpOpen && dialog.open) dialog.close();
  }, [helpOpen]);

  useEffect(() => {
    try {
      if (dirty) sessionStorage.setItem(draftKey, JSON.stringify({ cards: cards.map(({ front, back }) => ({ front, back })) }));
      else sessionStorage.removeItem(draftKey);
    } catch {
      // The storage write is external synchronization; report its failure once.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setStorageFailed(true);
    }
  }, [cards, draftKey, dirty]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const clearFeedback = () => { setError(''); setServerRows(null); setResult(''); };
  const updateCard = (id, field, value) => {
    clearFeedback();
    if (editingCard) onEditChange(field, value);
    else setCards((current) => current.map((card) => card.id === id ? { ...card, [field]: value } : card));
  };
  const focusRow = (index, invalid = false) => requestAnimationFrame(() => {
    const row = editor.current?.querySelectorAll('article')[index];
    (invalid ? row?.querySelector('[aria-invalid="true"]') : row?.querySelector('textarea'))?.focus();
  });
  const pasteCards = (event) => {
    if (disabled) return;
    const source = event.clipboardData.getData('text/plain');
    try {
      const parsed = getPastedCards(source);
      if (!parsed) return;
      event.preventDefault();
      const incoming = parsed.map((card) => ({ ...card, id: crypto.randomUUID() }));
      const next = appendPastedCards(cards, incoming);
      if (editingCard) {
        const original = existingCards.find((card) => card.id === editingCard.id);
        if (original && (original.front !== editingCard.front || original.back !== editingCard.back)
          && !window.confirm('تغییرات ذخیره‌نشدهٔ این کارت کنار گذاشته شود و کارت‌های JSON به پیش‌نویس اضافه شوند؟')) return;
      }
      clearFeedback();
      setCards(next);
      setValidated(false);
      if (editingCard) onCancelEdit();
      setResult(`${incoming.length.toLocaleString('fa-IR')} کارت اضافه شد؛ آمادهٔ بررسی و ثبت.`);
      focusRow(next.length - incoming.length);
    } catch (err) {
      event.preventDefault();
      setError(err.message);
    }
  };
  const submit = async (event) => {
    event.preventDefault();
    if (disabled) return;
    clearFeedback();
    setValidated(true);
    if (!activeCards.length || activeCards.length > MAX_BULK_CARDS || invalidCount) {
      setError('برای هر کارت، روی کارت و پشت کارت را کامل کنید؛ ردیف‌های اضافی را حذف کنید.');
      focusRow(checks.findIndex((check) => check.front || check.back), true);
      return;
    }
    try {
      const payload = activeCards.map(({ front, back }) => ({ front: front.trim(), back: back.trim() }));
      if (editingCard) {
        await onUpdate(payload[0]);
        setResult('تغییرات کارت ذخیره شد.');
      } else {
        await onSave(payload);
        setCards([emptyCard()]);
        setResult(`${activeCards.length.toLocaleString('fa-IR')} کارت ثبت شد.`);
      }
      setValidated(false);
    } catch (err) {
      const rowErrors = err.details?.cards || ((editingCard || activeCards.length === 1) && err.details && typeof err.details === 'object' ? [err.details] : null);
      setServerRows(Array.isArray(rowErrors) || (rowErrors && typeof rowErrors === 'object') ? rowErrors : null);
      setError(err.status && err.status < 500
        ? `کارت‌ها ثبت نشدند. پیش‌نویس حفظ شده است. ${err.message}`
        : `پاسخ قطعی از سرور دریافت نشد. پیش‌نویس حفظ شده است؛ پیش از ارسال دوباره، «به‌روزرسانی فهرست» را بزنید و کارت‌های دسته را بررسی کنید تا کارت تکراری نسازید. ${err.message}`);
    }
  };

  return (
    <form onSubmit={submit} className={styles.editor} ref={editor} aria-label={editingCard ? 'ویرایش کارت' : 'افزودن کارت‌ها'}>
      <fieldset disabled={disabled}>
        <div className={styles.reviewHeader}>
          <h2>{editingCard ? 'ویرایش کارت' : 'افزودن کارت'}</h2>
          <button type="button" className={styles.helpButton} aria-label="راهنمای ورود کارت‌ها" title="راهنمای ورود کارت‌ها" onClick={() => setHelpOpen(true)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M9.7 9a2.4 2.4 0 1 1 4.1 1.7c-1.1 1.1-1.8 1.4-1.8 3" /><path d="M12 17.2h.01" /></svg>
          </button>
          <dialog ref={helpDialog} className={styles.helpDialog} aria-labelledby={`${prefix}-help-title`} onClose={() => setHelpOpen(false)}>
            <div className={styles.helpContent}>
            <div className={styles.helpHeader}>
              <h2 id={`${prefix}-help-title`}>راهنمای ورود کارت‌ها</h2>
              <button type="button" className={styles.helpClose} aria-label="بستن راهنما" onClick={() => setHelpOpen(false)}>×</button>
            </div>
            <p>برای افزودن چند کارت، ردیف اضافه کنید یا JSON کارت‌ها را در هرکدام از فیلدها پیست کنید. کارت‌ها به انتهای پیش‌نویس اضافه می‌شوند و متن قبلی حفظ می‌شود. سپس آن‌ها را ویرایش و ثبت کنید.</p>
            <pre dir="ltr" className={styles.example}>{'[\n  {"front": "پرسش اول", "back": "پاسخ اول"},\n  {"front": "پرسش دوم", "back": "پاسخ دوم"}\n]'}</pre>
            <p>ساختار دارای کلید cards هم پذیرفته می‌شود. حداکثر ۵۰۰ کارت در هر نوبت؛ هر دو سمت کارت لازم است. پیش‌نویس تا بسته شدن برگه در مرورگر حفظ می‌شود. پیست JSON هنگام ویرایش، شما را به افزودن کارت‌های جدید برمی‌گرداند.</p>
            </div>
          </dialog>
        </div>
        {storageFailed && <p className={styles.error} role="alert">ذخیرهٔ موقت در مرورگر در دسترس نیست؛ پیش از خروج متن خود را کپی کنید.</p>}
        {duplicateCount > 0 && <p className={styles.notice} role="status">{duplicateCount.toLocaleString('fa-IR')} کارت با متن یکسان در این پیش‌نویس یا دسته وجود دارد. در صورت نیاز حذفشان کنید؛ ثبت کارت تکراری مجاز است.</p>}
        <div className={styles.rows}>
          {activeCards.map((card, index) => {
            const check = checks[index];
            const rowError = serverRows?.[index];
            const serverError = errorText(rowError);
            return <article key={card.id} className={styles.row} aria-label={`کارت ${index + 1}`}>
              {!editingCard && <button type="button" className={styles.remove} aria-label={`حذف کارت ${index + 1} از پیش‌نویس`} title="حذف کارت از پیش‌نویس" onClick={() => { clearFeedback(); setCards((current) => current.length === 1 ? [emptyCard()] : current.filter((item) => item.id !== card.id)); }}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7" /></svg>
              </button>}
              <div className={styles.fields}>
                {['front', 'back'].map((field) => <label key={field}>
                  {field === 'front' ? 'روی کارت' : 'پشت کارت'}
                  <textarea dir="auto" rows={2} value={card[field]} onPaste={pasteCards} aria-invalid={validated && check[field]} aria-describedby={validated && check[field] ? `${prefix}-${card.id}-${field}` : undefined} onChange={(event) => updateCard(card.id, field, event.target.value)} />
                  {validated && check[field] && <span id={`${prefix}-${card.id}-${field}`} className={styles.fieldError}>این سمت کارت را کامل کنید.</span>}
                </label>)}
              </div>
              {serverError && <p className={styles.fieldError} role="alert">خطای این کارت: {serverError}</p>}
            </article>;
          })}
        </div>
        {!editingCard && <Button type="button" variant="outline" className={styles.addButton} disabled={cards.length >= MAX_BULK_CARDS} onClick={() => { clearFeedback(); setCards((current) => [...current, emptyCard()]); focusRow(cards.length); }}>+ افزودن کارت دیگر</Button>}
        {!editingCard && cards.length >= MAX_BULK_CARDS && <p className={styles.hint}>ظرفیت این نوبت تکمیل است؛ حداکثر ۵۰۰ کارت.</p>}
        {error && <p className={styles.error} role="alert">{error}</p>}
        {result && <p className={styles.notice} role="status">{result}</p>}
        <div className={styles.submitBar}>
          <div className={styles.primaryActions}>
            <Button type="submit" loading={saving}>{editingCard ? 'ذخیره تغییرات' : activeCards.length === 1 ? 'ذخیره کارت' : `ثبت ${activeCards.length.toLocaleString('fa-IR')} کارت`}</Button>
            {editingCard ? <Button type="button" variant="outline" onClick={() => { clearFeedback(); setValidated(false); onCancelEdit(); }}>انصراف از ویرایش</Button> : footerAction}
          </div>
          {!editingCard && dirty && <Button type="button" variant="outline" onClick={() => {
            if (!window.confirm('پیش‌نویس کارت‌ها پاک شود؟')) return;
            setCards([emptyCard()]); setValidated(false); clearFeedback();
          }}>پاک کردن پیش‌نویس</Button>}
        </div>
      </fieldset>
    </form>
  );
}
