import { useContext, useEffect, useId, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../../contexts/auth-context';
import { backendApi } from '../../services/backendApi';
import { canEditContent } from '../../utils/access';
import { errorMessage } from '../../utils/errors';
import { setDashboardCache } from '../../state/dashboardCache';
import Button from '../Button/Button';
import PublicationActions from '../PublicationActions/PublicationActions';
import styles from './DeckCard.module.css';
export default function DeckCard({ deck, group, onChange, onToggleFollow, variant }) {
  const { user } = useContext(AuthContext);
  const [working, setWorking] = useState('');
  const [error, setError] = useState('');
  const [state, setState] = useState({ following: deck.is_following, studying: deck.is_studying });
  const locked = useRef(false);
  const trigger = useRef(null);
  const menu = useRef(null);
  const alert = useRef(null);
  const publicationPanel = useRef(null);
  const menuId = useId();
  const [menuStart, setMenuStart] = useState(null);
  const [publicationOpen, setPublicationOpen] = useState(false);
  const [publicationBusy, setPublicationBusy] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [failedAction, setFailedAction] = useState('');
  const [notice, setNotice] = useState('');
  const dashboard = variant === 'dashboard';
  const navigate = useNavigate();
  const editable = canEditContent(deck, user, group);
  const available = !deck.group || deck.publication_status === 'published';
  useEffect(() => {
    if (menuStart == null) return;
    const options = menu.current?.querySelectorAll('[role="menuitem"]');
    if (options?.length) options[menuStart === 'last' ? options.length - 1 : 0].focus();
  }, [menuStart]);
  useEffect(() => { if (dashboard && error) alert.current?.focus(); }, [dashboard, error]);
  useEffect(() => { if (publicationOpen) publicationPanel.current?.focus(); }, [publicationOpen]);
  const run = async (kind) => {
    if (locked.current) return;
    locked.current = true; setWorking(kind); setError(''); setNotice('');
    try {
      if (kind === 'follow') {
        const value = await backendApi.decks.toggleFollow(deck.code);
        setState((current) => ({ ...current, following: value.is_following }));
        onToggleFollow?.(deck.code, value.is_following);
        if (dashboard) setNotice(value.is_following ? 'دسته دنبال شد.' : 'دنبال‌کردن دسته متوقف شد.');
      } else {
        const value = await backendApi.study.enrollment(deck.code, !state.studying);
        setState((current) => ({ ...current, studying: value.is_active }));
        if (kind === 'start' && !value.is_active) throw new Error('مطالعه فعال نشد.');
        if (dashboard) setNotice(value.is_active ? 'مطالعه فعال شد.' : 'مطالعه متوقف شد.');
        if (kind === 'start') navigate(`/study/${deck.code}`);
      }
      setDashboardCache(null); onChange?.();
    } catch (err) { setError(errorMessage(err)); setFailedAction(kind); }
    finally { locked.current = false; setWorking(''); }
  };
  if (dashboard) {
    const busy = Boolean(working) || publicationBusy;
    const showPublication = editable && Boolean(deck.group);
    const hasMenu = editable || available;
    const closeMenu = () => { setMenuStart(null); trigger.current?.focus(); };
    const choose = (action) => { closeMenu(); action(); };
    const edit = (section) => navigate(`/deck/${deck.code}/edit?section=${section}`);
    const handleMenuKey = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault(); closeMenu(); return;
      }
      const options = [...event.currentTarget.querySelectorAll('[role="menuitem"]')];
      const index = options.indexOf(event.target);
      const next = { ArrowDown: (index + 1) % options.length, ArrowUp: (index - 1 + options.length) % options.length, Home: 0, End: options.length - 1 }[event.key];
      if (next != null) { event.preventDefault(); options[next]?.focus(); }
    };
    return <article className={`${styles.card} ${styles.dashboard}`} aria-busy={busy}>
      <div className={styles.dashboardHeader}>
        <h3 className={styles.title}>{deck.title}</h3>
        {hasMenu && <div className={styles.menuAnchor} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setMenuStart(null); }}>
          <button type="button" ref={trigger} className={styles.menuTrigger} aria-label={`گزینه‌های ${deck.title}`} aria-haspopup="menu" aria-expanded={menuStart != null} aria-controls={menuStart != null ? menuId : undefined} aria-disabled={busy || undefined}
            onClick={() => { if (!busy) setMenuStart(menuStart == null ? 'first' : null); }}
            onKeyDown={(event) => {
              if (event.key === 'Escape' && menuStart != null) closeMenu();
              if (!busy && ['ArrowDown', 'ArrowUp'].includes(event.key)) {
                event.preventDefault();
                setMenuStart(event.key === 'ArrowUp' ? 'last' : 'first');
              }
            }}><svg className={styles.menuDots} viewBox="0 0 16 4" aria-hidden="true"><circle cx="2" cy="2" r="1.5" /><circle cx="8" cy="2" r="1.5" /><circle cx="14" cy="2" r="1.5" /></svg></button>
          {menuStart != null && <div id={menuId} ref={menu} role="menu" aria-label={`گزینه‌های ${deck.title}`} className={styles.menu} onKeyDown={handleMenuKey}>
            {editable && <>
              <button type="button" role="menuitem" tabIndex={-1} onClick={() => choose(() => edit('details'))}>ویرایش دسته</button>
              <button type="button" role="menuitem" tabIndex={-1} onClick={() => choose(() => edit('cards'))}>ویرایش کارت‌ها</button>
            </>}
            {available && <button type="button" role="menuitem" tabIndex={-1} onClick={() => choose(() => run('follow'))}>{state.following ? 'لغو دنبال‌کردن' : 'دنبال‌کردن'}</button>}
            {available && state.studying && <button type="button" role="menuitem" tabIndex={-1} onClick={() => choose(() => run('enrollment'))}>توقف مطالعه</button>}
            {showPublication && <button type="button" role="menuitem" tabIndex={-1} onClick={() => choose(() => setPublicationOpen(true))}>وضعیت انتشار</button>}
          </div>}
        </div>}
      </div>
      <p className={styles.metadata}>{[deck.group_name || group?.name, deck.subject_name, `${(deck.card_count || 0).toLocaleString('fa-IR')} کارت`].filter(Boolean).join(' · ')}</p>
      {deck.description && <>
        <p className={`${styles.description} ${!expanded ? styles.clamped : ''}`}>{deck.description}</p>
        {deck.description.trim().length > 60 && <button type="button" disabled={busy} className={styles.more} aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{expanded ? 'کمتر' : 'بیشتر'}</button>}
      </>}
      <div className={styles.dashboardActions}>
        {available && <Button size="sm" className={styles.primary} disabled={busy} loading={working === 'start'} onClick={() => state.studying ? navigate(`/study/${deck.code}`) : run('start')}>{state.studying ? 'مرور' : 'شروع مطالعه'}</Button>}
        <Button variant="outline" size="sm" disabled={busy} onClick={() => navigate(`/deck/${deck.code}`)}>مشاهده کارت‌ها</Button>
      </div>
      {publicationOpen && showPublication && <div ref={publicationPanel} tabIndex={-1} onKeyDown={(event) => {
        if (event.key === 'Escape' && !publicationBusy) { setPublicationOpen(false); closeMenu(); }
      }}>
        <PublicationActions content={deck} group={group} onChange={onChange} onBusyChange={setPublicationBusy} />
        <Button size="sm" variant="outline" fullWidth={false} disabled={busy} onClick={() => { setPublicationOpen(false); closeMenu(); }}>بستن وضعیت انتشار</Button>
      </div>}
      {error && <div className={styles.failure}><p role="alert" tabIndex={-1} ref={alert}>{error}</p><Button size="sm" variant="outline" disabled={busy} fullWidth={false} onClick={() => run(failedAction)}>تلاش دوباره</Button></div>}
      {notice && <p role="status" className={styles.feedback}>{notice}</p>}
    </article>;
  }
  return <article className={styles.card}>
    <div className={styles.header}><div><h3 className={styles.title}>{deck.title}</h3><div className={styles.creator}>توسط {deck.creator || 'ناشناس'}</div></div>
      <div className={styles.deckTools}>{editable && <button type="button" className={styles.pencil} onClick={() => navigate(`/deck/${deck.code}/edit?section=details`)} aria-label="ویرایش دسته"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z" /></svg></button>}<span className={styles.badge}>{(deck.card_count || 0).toLocaleString('fa-IR')} کارت</span></div>
    </div>
    {(deck.group_name || deck.subject_name) && <p>{[deck.group_name, deck.subject_name].filter(Boolean).join(' · ')}</p>}
    <p className={styles.description}>{deck.description}</p>
    <div className={styles.actions}><Button variant="outline" size="sm" onClick={() => navigate(`/deck/${deck.code}`)}>مشاهده کارت‌ها</Button>{editable && <Button variant="outline" size="sm" onClick={() => navigate(`/deck/${deck.code}/edit?section=cards`)}>ویرایش کارت‌ها</Button>}</div>
    {available && <div className={styles.actions}>
      <Button variant="outline" size="sm" disabled={Boolean(working)} loading={working === 'follow'} onClick={() => run('follow')}>{state.following ? 'لغو دنبال‌کردن' : 'دنبال‌کردن'}</Button>
      <Button size="sm" variant={state.studying ? 'outline' : 'primary'} disabled={Boolean(working)} loading={working === 'enrollment'} onClick={() => run('enrollment')}>{state.studying ? 'توقف مطالعه' : 'فعال‌کردن مطالعه'}</Button>
    </div>}
    <PublicationActions content={deck} group={group} onChange={onChange} />
    {error && <p role="alert" className="field-error">{error}</p>}
    {available && state.studying && <Button variant="warning" size="sm" onClick={() => navigate(`/study/${deck.code}`)}>مرور این دسته</Button>}
  </article>;
}
