import { useState, useContext, useEffect, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { AuthContext } from '../../contexts/AuthContext';
import { useToast } from '../../hooks/useToast';
import Button from '../../components/Button/Button';
import Input from '../../components/Input/Input';
import styles from './Login.module.css';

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
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [googleError, setGoogleError] = useState('');

  const { login, loginWithGoogle, loginWithGoogleCode } = useContext(AuthContext);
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
      navigate('/');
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
      navigate('/');
    } catch (loginError) {
      setGoogleError(loginError.message || 'ورود با گوگل انجام نشد.');
    } finally {
      setLoading(false);
    }
  }, [loginWithGoogleCode, showToast, navigate]);

  const openGoogleLogin = useCallback(async () => {
    if (!GOOGLE_CLIENT_ID) {
      setGoogleError('برای ورود با گوگل، VITE_GOOGLE_CLIENT_ID را در تنظیمات فرانت‌اند وارد کنید.');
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
    setError('');
    setLoading(true);

    try {
      const result = await login(username, password);
      if (result.success) {
        showToast('ورود موفق بود', 'success');
        navigate('/');
      } else {
        setError(result.error);
      }
    } catch {
      setError('خطا در ارتباط با سرور');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.container}>
      <h1 className={styles.title}>Quizlab</h1>
      <p className={styles.subtitle}>یادگیری با جعبه لایتنر</p>

      {(error || !GOOGLE_CLIENT_ID) && (
        <div className={styles.error}>
          {error || 'تنظیم شناسهٔ ورود گوگل در فرانت انجام نشده است'}
        </div>
      )}

      <form onSubmit={handleSubmit} className={styles.form}>
        <Input
          placeholder="نام کاربری یا ایمیل"
          value={username}
          className={styles.input}
          onChange={(e) => setUsername(e.target.value)}
          required
          aria-label="نام کاربری یا ایمیل"
        />
        <Input
          type="password"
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
        <button
          className={styles.google_button}
          type="button"
          onClick={openGoogleLogin}
          disabled={loading || !GOOGLE_CLIENT_ID}
        >
          ادامه با گوگل
        </button>
        {googleError && <span className={styles.google_error} role="status">{googleError}</span>}
      </div>

      <div className={styles.links}>
        <Link to="/forgot-password" className={styles.link}>
          فراموشی رمز
        </Link>
        &nbsp; · &nbsp;
        <Link to="/register" className={styles.link}>
          ثبت‌نام
        </Link>
      </div>
    </div>
  );
}
