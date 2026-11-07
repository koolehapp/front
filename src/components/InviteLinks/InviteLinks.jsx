import { useCallback, useRef, useState } from 'react';
import { useRemote } from '../../hooks/useRemote';
import { backendApi } from '../../services/backendApi';
import { rows, canEditGroup } from '../../utils/access';
import { errorMessage, persianDate } from '../../utils/errors';
import Button from '../Button/Button';
export default function InviteLinks({ group }) {
  if (!group.is_member || !canEditGroup(group)) return null;
  return <ManagerLinks key={group.id} group={group} />;
}
function ManagerLinks({ group }) {
  const load = useCallback(() => backendApi.groups.inviteLinks(group.id), [group.id]);
  const { data, loading, error, refresh } = useRemote(load);
  const [days, setDays] = useState(7);
  const [max, setMax] = useState('');
  const [issued, setIssued] = useState(null);
  const [working, setWorking] = useState('');
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');
  const locked = useRef(false);
  const link = issued ? `${window.location.origin}/invite/${issued.token}` : '';
  const run = async (id) => {
    if (locked.current) return;
    locked.current = true; setWorking(String(id)); setActionError(''); setNotice('');
    try {
      if (id === 'create') {
        setIssued(await backendApi.groups.createInviteLink(group.id, { expires_in_days: Number(days), max_uses: max ? Number(max) : null }));
      } else {
        await backendApi.groups.revokeInviteLink(group.id, id);
        if (issued?.id === id) setIssued(null);
        setNotice('لینک دعوت باطل شد.');
      }
      refresh();
    } catch (err) { setActionError(errorMessage(err)); }
    finally { locked.current = false; setWorking(''); }
  };
  return <section className="summary-box" aria-label="لینک‌های دعوت">
    <h3>لینک دعوت کلاس</h3>
    <form className="form-stack" onSubmit={(e) => { e.preventDefault(); run('create'); }}>
      <label>اعتبار به روز<input type="number" min={1} max={30} required value={days} onChange={(e) => setDays(e.target.value)} /></label>
      <label>ظرفیت پذیرش (خالی: بدون سقف)<input type="number" min={1} value={max} onChange={(e) => setMax(e.target.value)} /></label>
      <Button type="submit" loading={working === 'create'} disabled={Boolean(working)}>ساخت لینک دعوت</Button>
    </form>
    {issued && <div className="form-stack"><p>لینک را اکنون کپی کنید؛ پس از بستن صفحه دوباره نمایش داده نمی‌شود.</p>
      <label>لینک تازه<input readOnly value={link} dir="ltr" onFocus={(e) => e.target.select()} /></label>
      <Button variant="outline" onClick={async () => {
        try { await navigator.clipboard.writeText(link); setNotice('لینک کپی شد.'); }
        catch { setNotice('لینک را از کادر بالا انتخاب و کپی کنید.'); }
      }}>کپی لینک</Button>
    </div>}
    {notice && <p role="status">{notice}</p>}
    {(actionError || error) && <p role="alert" className="field-error">{actionError || errorMessage(error)}</p>}
    {error && <Button onClick={refresh}>تلاش دوباره</Button>}
    {loading ? <p role="status">دریافت لینک‌ها…</p> : !error && !rows(data).length ? <p>لینک دعوتی ساخته نشده است.</p> : rows(data).map((item) => <div key={item.id} className="publication">
      <span>انقضا: {persianDate(item.expires_at)} · استفاده: {item.uses.toLocaleString('fa-IR')}{item.max_uses ? ` از ${item.max_uses.toLocaleString('fa-IR')}` : ''}</span>
      {item.revoked_at ? <p>باطل‌شده</p> : <Button fullWidth={false} size="sm" variant="outline" loading={working === String(item.id)} disabled={Boolean(working)} onClick={() => run(item.id)}>ابطال لینک</Button>}
    </div>)}
  </section>;
}
