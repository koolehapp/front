import { useContext, useRef, useState } from 'react';
import { Navigate, useParams, useSearchParams } from 'react-router-dom';
import { AuthContext } from '../../contexts/auth-context';
import { backendApi } from '../../services/backendApi';
import { errorMessage } from '../../utils/errors';
import { loginDestination, pendingInvite } from '../../utils/destination';
import Button from '../../components/Button/Button';
import ButtonLink from '../../components/Button/ButtonLink';

export default function Account({ mode = 'register' }) {
  const { key: pathKey } = useParams();
  const [params] = useSearchParams();
  return <AccountForm key={`${mode}:${pathKey || params.get('key') || ''}`} mode={mode} initialKey={pathKey || params.get('key') || ''} />;
}
function AccountForm({ mode, initialKey }) {
  const { token } = useContext(AuthContext);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [key, setKey] = useState(initialKey);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const locked = useRef(false);
  if (token && mode === 'register') return <Navigate to={loginDestination()} replace />;
  const run = async (event) => {
    event.preventDefault();
    if (locked.current) return;
    locked.current = true;
    setWorking(true); setError('');
    try {
      if (mode === 'register') {
        await backendApi.auth.register({ email: email.trim(), password });
        setPassword('');
        setSuccess('لینک تأیید برای ایمیل شما فرستاده شد. ایمیل را تأیید کنید و سپس وارد شوید.');
      } else if (mode === 'verify') {
        await backendApi.auth.verifyEmail(key.trim());
        setSuccess('ایمیل تأیید شد. اکنون وارد حساب خود شوید.');
      } else {
        await backendApi.auth.resendEmail(email.trim());
        setSuccess('اگر ایمیل نیاز به تأیید داشته باشد، لینک تأیید برای آن ارسال می‌شود.');
      }
    } catch (err) { setError(errorMessage(err)); }
    finally { locked.current = false; setWorking(false); }
  };
  return <main className="account-panel" dir="rtl">
    <h1>{mode === 'register' ? 'ساخت حساب کوله' : mode === 'verify' ? 'تأیید ایمیل' : 'ارسال دوبارهٔ ایمیل تأیید'}</h1>
    {pendingInvite() && <p>پس از ورود به دعوت کلاس برمی‌گردید.</p>}
    {error && <p role="alert" className="field-error">{error}</p>}
    {success ? <><p role="status">{success}</p><ButtonLink to="/login">ورود به حساب</ButtonLink></> : <form onSubmit={run} aria-busy={working}>
      {mode === 'verify' ? <label>کلید تأیید<input value={key} onChange={(e) => setKey(e.target.value)} required autoComplete="off" dir="ltr" /></label> :
        <label>ایمیل<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required dir="ltr" /></label>}
      {mode === 'register' && <label>رمز عبور<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="new-password" /></label>}
      <Button type="submit" loading={working}>{mode === 'register' ? 'ثبت‌نام' : mode === 'verify' ? 'تأیید ایمیل' : 'ارسال لینک تأیید'}</Button>
    </form>}
    <nav className="inline-actions"><ButtonLink to="/login">ورود</ButtonLink><ButtonLink to="/resend-email">ارسال دوبارهٔ ایمیل تأیید</ButtonLink></nav>
  </main>;
}
