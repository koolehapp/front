import { useContext, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../../contexts/auth-context';
import { backendApi } from '../../services/backendApi';
import { canEditContent } from '../../utils/access';
import { errorMessage } from '../../utils/errors';
import { setDashboardCache } from '../../state/dashboardCache';
import Button from '../Button/Button';
import PublicationActions from '../PublicationActions/PublicationActions';
import styles from './DeckCard.module.css';
export default function DeckCard({ deck, group, onChange, onToggleFollow }) {
  const { user } = useContext(AuthContext);
  const [working, setWorking] = useState('');
  const [error, setError] = useState('');
  const [state, setState] = useState({ following: deck.is_following, studying: deck.is_studying });
  const locked = useRef(false);
  const navigate = useNavigate();
  const editable = canEditContent(deck, user, group);
  const available = !deck.group || deck.publication_status === 'published';
  const run = async (kind) => {
    if (locked.current) return;
    locked.current = true; setWorking(kind); setError('');
    try {
      if (kind === 'follow') {
        const value = await backendApi.decks.toggleFollow(deck.code);
        setState((current) => ({ ...current, following: value.is_following }));
        onToggleFollow?.(deck.code, value.is_following);
      } else {
        const value = await backendApi.study.enrollment(deck.code, !state.studying);
        setState((current) => ({ ...current, studying: value.is_active }));
      }
      setDashboardCache(null); onChange?.();
    } catch (err) { setError(errorMessage(err)); }
    finally { locked.current = false; setWorking(''); }
  };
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
