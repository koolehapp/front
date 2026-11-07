import { useState, useContext, useEffect, useCallback, useRef } from 'react';
import { useNavigate, Link, Navigate } from 'react-router-dom';
import { AuthContext } from '../../contexts/auth-context';
import { useToast } from '../../hooks/useToast';
import Button from '../../components/Button/Button';
import Input from '../../components/Input/Input';
import styles from './Login.module.css';
import { loginDestination, pendingInvite } from '../../utils/destination';

const GOOGLE_SCRIPT_URL = 'https://accounts.google.com/gsi/client';
const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;
let googleIdentityScriptPromise;

const loadGoogleIdentityServices = () => {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (googleIdentityScriptPromise) return googleIdentityScriptPromise;

  const scriptPromise = new Promise((resolve, reject) => {
    let script = document.getElementById('google-oauth');
    const handleLoad = () => {
      if (window.google?.accounts?.id) {
        resolve();
      } else {
        reject(new Error('کتابخانه ورود گوگل بارگذاری نشد.'));
      }
    };
    const handleError = () => reject(new Error('بارگذاری سرویس گوگل انجام نشد.'));

    if (script) {
      script.addEventListener('load', handleLoad, { once: true });
      script.addEventListener('error', handleError, { once: true });
      return;
    }

    script = document.createElement('script');
    script.id = 'google-oauth';
    script.src = GOOGLE_SCRIPT_URL;
    script.async = true;
    script.defer = true;
    script.addEventListener('load', handleLoad, { once: true });
    script.addEventListener('error', handleError, { once: true });
    document.head.appendChild(script);
  });

  googleIdentityScriptPromise = scriptPromise.catch((loadError) => {
    googleIdentityScriptPromise = undefined;
    throw loadError;
  });
  return googleIdentityScriptPromise;
};

export default function Login() {
  const locked = useRef(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [googleError, setGoogleError] = useState('');

  const { token, login, loginWithGoogle, loginWithGoogleCode } = useContext(AuthContext);
  const { showToast } = useToast();
  const navigate = useNavigate();

  const handleGoogleCredential = useCallback(async (response) => {
    setLoading(true);
    setGoogleError('');
    try {
      if (!response?.credential) throw new Error('توکن ورود گوگل دریافت نشد.');
      const result = await loginWithGoogle(response.credential);
      if (!result.success) throw new Error(result.error || 'ورود با گوگل انجام نشد.');
      showToast('ورود با گوگل موفق بود', 'success');
      navigate(loginDestination(), { replace: true });
    } catch (loginError) {
      setGoogleError(loginError.message || 'ورود با گوگل انجام نشد.');
    } finally {
      setLoading(false);
    }
  }, [loginWithGoogle, showToast, navigate]);

  const handleGoogleCode = useCallback(async (response) => {
    setLoading(true);
    setGoogleError('');
    try {
      if (!response?.code) throw new Error('کد ورود گوگل دریافت نشد.');
      const result = await loginWithGoogleCode(response.code);
      if (!result.success) throw new Error(result.error || 'ورود با گوگل انجام نشد.');
      showToast('ورود با گوگل موفق بود', 'success');
      navigate(loginDestination(), { replace: true });
    } catch (loginError) {
      setGoogleError(loginError.message || 'ورود با گوگل انجام نشد.');
    } finally {
      setLoading(false);
    }
  }, [loginWithGoogleCode, showToast, navigate]);

  const openGoogleLogin = useCallback(async () => {
    if (!GOOGLE_CLIENT_ID) {
      setGoogleError('ورود با گوگل در دسترس نیست. با ایمیل یا نام کاربری وارد شوید.');
      return;
    }
    setGoogleError('');
    try {
      await loadGoogleIdentityServices();
      if (!window.google?.accounts?.oauth2) {
        throw new Error('سرویس ورود گوگل آماده نیست؛ چند لحظه دیگر دوباره امتحان کن.');
      }
      window.google.accounts.oauth2.initCodeClient({
        client_id: GOOGLE_CLIENT_ID,
        scope: 'openid email profile',
        ux_mode: 'popup',
        callback: handleGoogleCode,
        error_callback: () => setGoogleError('ورود گوگل لغو شد یا پنجرهٔ آن باز نشد.'),
      }).requestCode();
    } catch (loginError) {
      setGoogleError(loginError.message || 'بارگذاری سرویس گوگل انجام نشد.');
    }
  }, [handleGoogleCode]);

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;

    let isActive = true;
    loadGoogleIdentityServices()
      .then(() => {
        if (!isActive) return;
        window.google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: handleGoogleCredential,
          use_fedcm_for_prompt: true,
        });
        window.google.accounts.id.prompt();
      })
      .catch((loadError) => {
        if (isActive) setGoogleError(loadError.message || 'بارگذاری سرویس گوگل انجام نشد؛ با نام کاربری وارد شو.');
      });

    return () => {
      isActive = false;
    };
  }, [handleGoogleCredential]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (locked.current) return;
    locked.current = true;
    setError('');
    setLoading(true);

    try {
      const result = await login(username, password);
      if (result.success) {
        showToast('ورود موفق بود', 'success');
        navigate(loginDestination(), { replace: true });
      } else {
        setError(result.error);
      }
    } catch {
      setError('خطا در ارتباط با سرور');
    } finally {
      locked.current = false;
      setLoading(false);
    }
  };

  if (token) return <Navigate to={loginDestination()} replace />;
  return (
    <div className={styles.container} dir="rtl">
      <h1 className={styles.title}>Kooleh</h1>
      <p className={styles.subtitle}>آسون یاد بگیر</p>

      {error && (
        <div className={styles.error} role="alert">
          {error}
        </div>
      )}

      {pendingInvite() && <p>پس از ورود به دعوت کلاس برمی‌گردید.</p>}
      <form onSubmit={handleSubmit} className={styles.form}>
        <Input
          autoComplete="username"
          placeholder="نام کاربری یا ایمیل"
          value={username}
          className={styles.input}
          onChange={(e) => setUsername(e.target.value)}
          required
          aria-label="نام کاربری یا ایمیل"
        />
        <Input
          type="password"
          autoComplete="current-password"
          placeholder="رمز عبور"
          value={password}
          className={styles.input}
          onChange={(e) => setPassword(e.target.value)}
          required
          aria-label="رمز عبور"
        />
        <Button
          className={styles.login_btn}
          type="submit"
          disabled={loading}
          loading={loading}
        >
          {loading ? 'در حال ورود...' : 'ورود'}
        </Button>
      </form>

      <hr className={styles.divider} />

      <div className={styles.google_button_container} aria-busy={loading}>
        <Button
          className={styles.google_button}
          variant="outline"
          type="button"
          onClick={openGoogleLogin}
          disabled={loading || !GOOGLE_CLIENT_ID}
        >
          <span className={styles.google_button_content}>
            <span>ادامه با گوگل</span>
            <svg
              className={styles.google_icon}
              viewBox="0 0 48 48"
              role="img"
              aria-label="Google"
            >
              <path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15Z" />
              <path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.6-5.1c-1.8 1.2-4.1 1.9-6.9 1.9-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44Z" />
              <path fill="#FBBC05" d="M12.6 27.5a12 12 0 0 1 0-7v-5.3H5.8a20 20 0 0 0 0 17.6l6.8-5.3Z" />
              <path fill="#EA4335" d="M24 12.1c3 0 5.7 1 7.8 3.1l5.8-5.8C34.1 6 29.5 4 24 4A20 20 0 0 0 5.8 15.2l6.8 5.3c1.6-4.8 6.1-8.4 11.4-8.4Z" />
            </svg>
            <svg
              className={styles.google_chevron}
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path d="m9 5 7 7-7 7" />
            </svg>
          </span>
        </Button>
        {googleError && <span className={styles.google_error} role="status">{googleError}</span>}
      </div>

      <div className={styles.links}>
        <Link to="/register" className={styles.link}>ساخت حساب</Link> · <Link to="/resend-email" className={styles.link}>تأیید ایمیل</Link>
      </div>
    </div>
  );
}
