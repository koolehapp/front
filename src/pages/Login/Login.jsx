import { useState, useContext, useEffect, useCallback, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { AuthContext } from '../../contexts/AuthContext';
import { useToast } from '../../hooks/useToast';
import Button from '../../components/Button/Button';
import Input from '../../components/Input/Input';
import styles from './Login.module.css';

const GOOGLE_SCRIPT_URL = 'https://accounts.google.com/gsi/client';
const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;

const loadGoogleIdentityServices = () => new Promise((resolve, reject) => {
  if (window.google?.accounts?.id) {
    resolve(window.google);
    return;
  }

  let script = document.querySelector(`script[src="${GOOGLE_SCRIPT_URL}"]`);
  const isNewScript = !script;
  if (!script) {
    script = document.createElement('script');
    script.src = GOOGLE_SCRIPT_URL;
    script.async = true;
    script.defer = true;
  }

  if (script.dataset.gisLoaded === 'true' && window.google?.accounts?.id) {
    resolve(window.google);
    return;
  }
  script.addEventListener('load', () => {
    script.dataset.gisLoaded = 'true';
    resolve(window.google);
  }, { once: true });
  script.addEventListener('error', () => reject(new Error('بارگذاری ورود گوگل ناموفق بود')), { once: true });
  if (isNewScript) document.head.appendChild(script);
});

export default function Login() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [googleReady, setGoogleReady] = useState(false);
  const googleButtonRef = useRef(null);
  const googleRequestInFlight = useRef(false);
  const submittedGoogleCredentials = useRef(new Set());

  const { login, loginWithGoogle } = useContext(AuthContext);
  const { showToast } = useToast();
  const navigate = useNavigate();

  const handleGoogleCallback = useCallback(async (credential) => {
    if (!credential) {
      return;
    }
    if (googleRequestInFlight.current) return;
    if (submittedGoogleCredentials.current.has(credential)) {
      setLoading(false);
      return;
    }

    setError('');
    submittedGoogleCredentials.current.add(credential);
    googleRequestInFlight.current = true;
    setLoading(true);
    try {
      const result = await loginWithGoogle(credential);
      if (result.success) {
        showToast('ورود با گوگل موفق بود', 'success');
        navigate('/');
      } else {
        setError(result.error);
      }
    } catch {
      setError('خطا در ورود با گوگل');
    } finally {
      googleRequestInFlight.current = false;
      setLoading(false);
    }
  }, [loginWithGoogle, showToast, navigate]);

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;

    let active = true;
    loadGoogleIdentityServices()
      .then((google) => {
        if (!active) return;
        google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          ux_mode: 'popup',
          callback: ({ credential }) => {
            if (credential) handleGoogleCallback(credential);
          },
        });
        google.accounts.id.renderButton(googleButtonRef.current, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          text: 'signin_with',
          shape: 'rectangular',
          logo_alignment: 'left',
          width: Math.min(320, document.documentElement.clientWidth - 40),
          locale: 'fa',
        });
        setGoogleReady(true);
      })
      .catch((err) => {
        if (active) setError(err.message);
      });

    return () => { active = false; };
  }, [handleGoogleCallback]);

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

      <div
        ref={googleButtonRef}
        className={styles.google_button_container}
        aria-busy={!googleReady || loading}
      />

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
