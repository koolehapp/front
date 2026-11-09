import { useContext, useRef, useState } from 'react';
import { AuthContext } from '../../contexts/auth-context';
import { backendApi } from '../../services/backendApi';
import { canModerate, contentStatus } from '../../utils/access';
import { errorMessage, publicationLabel, persianDate } from '../../utils/errors';
import { setDashboardCache } from '../../state/dashboardCache';
import { assignmentsChanged } from '../../state/assignments';
import Button from '../Button/Button';
export default function PublicationActions({ content, group, resource = 'decks', onChange, onBusyChange, onAccessLost }) {
  const { user } = useContext(AuthContext);
  const [working, setWorking] = useState('');
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const locked = useRef(false);
  const status = contentStatus(content);
  const manager = canModerate(content, group);
  const author = user?.username && [content.creator, content.created_by].includes(user.username) && (resource !== 'assignments' || group?.is_member);
  if (!content.group) return null;
  const run = async (action) => {
    if (locked.current) return;
    locked.current = true; setWorking(action); setError(''); onBusyChange?.(true);
    try {
      const value = await backendApi[resource][action](content.code || content.id, reason.trim());
      if (resource === 'assignments') assignmentsChanged(); else setDashboardCache(null);
      setRejecting(false); setReason(''); await onChange?.(value);
    } catch (err) { setError(errorMessage(err)); if ([403, 404].includes(err.status)) onAccessLost?.(err); }
    finally { locked.current = false; setWorking(''); onBusyChange?.(false); }
  };
  return <section className="publication" aria-label="وضعیت انتشار">
    <span className="status-label">{publicationLabel(status)}</span>
    {content.rejection_reason && <p>دلیل رد: {content.rejection_reason}</p>}
    {content.approved_at && <p>تأیید: {persianDate(content.approved_at)}{content.approved_by ? ` · ${content.approved_by}` : ''}</p>}
    {content.last_edited_by && <p>آخرین ویرایش: {content.last_edited_by} · {persianDate(content.updated_at)}</p>}
    <div className="inline-actions">
      {author && ['draft', 'rejected'].includes(status) && <Button fullWidth={false} size="sm" disabled={Boolean(working)} loading={working === 'submit'} onClick={() => run('submit')}>ارسال برای تأیید</Button>}
      {manager && status !== 'published' && <Button fullWidth={false} size="sm" disabled={Boolean(working)} loading={working === 'publish'} onClick={() => run('publish')}>انتشار</Button>}
      {manager && status === 'pending' && <Button fullWidth={false} size="sm" variant="outline" disabled={Boolean(working)} onClick={() => setRejecting(!rejecting)}>رد پیشنهاد</Button>}
    </div>
    {rejecting && <form className="form-stack" onSubmit={(e) => { e.preventDefault(); if (reason.trim()) run('reject'); else setError('دلیل رد را وارد کنید.'); }}>
      <label>دلیل رد<textarea value={reason} onChange={(e) => setReason(e.target.value)} required maxLength={5000} /></label>
      <Button type="submit" loading={working === 'reject'} disabled={Boolean(working)}>ثبت رد پیشنهاد</Button>
    </form>}
    {error && <p role="alert" className="field-error">{error}</p>}
  </section>;
}
