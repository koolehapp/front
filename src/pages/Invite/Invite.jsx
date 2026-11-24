import { useContext, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AuthContext } from '../../contexts/auth-context';
import { backendApi } from '../../services/backendApi';
import { rememberInvite, clearInvite, safeInviteDestination } from '../../utils/destination';
import { errorMessage } from '../../utils/errors';
import { setDashboardCache } from '../../state/dashboardCache';
import Button from '../../components/Button/Button';
import ButtonLink from '../../components/Button/ButtonLink';
import Loader from '../../components/Loader/Loader';
export default function Invite() {
  const { token } = useParams();
  return <InviteContent key={token} invitationToken={token} />;
}
function InviteContent({ invitationToken }) {
  const { token, loading: authLoading } = useContext(AuthContext);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [retry, setRetry] = useState(0);
  const locked = useRef(false);
  const navigate = useNavigate();
  const destination = safeInviteDestination(`/invite/${invitationToken}`);
  useEffect(() => {
    let active = true;
    if (!destination) { Promise.resolve().then(() => { if (active) { setError({ status: 404 }); setLoading(false); } }); return () => { active = false; }; }
    rememberInvite(destination);
    backendApi.inviteLinks.preview(invitationToken).then((value) => {
      if (active) { setData(value); setError(null); rememberInvite(value.invite_destination); }
    }).catch((err) => { if (active) setError(err); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [invitationToken, destination, retry]);
  const accept = async () => {
    if (locked.current || !token) return;
    locked.current = true; setWorking(true); setError(null);
    try {
      const result = await backendApi.inviteLinks.accept(invitationToken);
      clearInvite(); setDashboardCache(null);
      navigate(`/groups/${result.group}`, { replace: true });
    } catch (err) { setError(err); }
    finally { locked.current = false; setWorking(false); }
  };
  const terminal = error && ['expired_invitation', 'revoked_invitation', 'exhausted_invitation', 'inviter_not_manager'].includes(error.code);
  return <main className="account-panel" dir="rtl">
    <h1>دعوت به کلاس</h1>
    {loading ? <Loader /> : <>
      {data && <><h2>{data.group_name}</h2><p className="plain-text">{data.group_description}</p></>}
      {error && <p role="alert" className="field-error">{errorMessage(error)}</p>}
      {!data && !terminal && <Button onClick={() => { setLoading(true); setRetry((n) => n + 1); }}>تلاش دوباره</Button>}
      {error?.code === 'email_not_verified' && <ButtonLink to="/resend-email">ارسال دوبارهٔ ایمیل تأیید</ButtonLink>}
      {data && !terminal && (token ? <Button onClick={accept} loading={working} disabled={authLoading}>پذیرش دعوت و عضویت در کلاس</Button> :
        <nav className="inline-actions"><ButtonLink to="/login" onClick={() => rememberInvite(destination)}>ورود و ادامه</ButtonLink><ButtonLink to="/register" onClick={() => rememberInvite(destination)}>ساخت حساب</ButtonLink></nav>)}
    </>}
  </main>;
}
