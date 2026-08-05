import { useState, useContext, useEffect, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { AuthContext } from '../../contexts/AuthContext';
import { useToast } from '../../hooks/useToast';
import Button from '../../components/Button/Button';
import Input from '../../components/Input/Input';
import { GOOGLE_AUTH_URL } from '../../utils/constants';
import styles from './Login.module.css';

export default function Login() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const { login, loginWithGoogle } = useContext(AuthContext);
  const { showToast } = useToast();
  const navigate = useNavigate();

  const handleGoogleCallback = useCallback(async (code) => {
    setLoading(true);
    try {
      const result = await loginWithGoogle(code);
      if (result.success) {
        showToast('ورود با گوگل موفق بود', 'success');
        navigate('/');
      } else {
        setError(result.error);
      }
    } catch {
      setError('خطا در ورود با گوگل');
    } finally {
      setLoading(false);
    }
  }, [loginWithGoogle, showToast, navigate]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    if (code) {
      handleGoogleCallback(code);
    }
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

  const handleGoogleLogin = () => {
    window.location.href = GOOGLE_AUTH_URL;
  };

  return (
    <div className={styles.container}>
      <h1 className={styles.title}>Flashlingo</h1>
      <p className={styles.subtitle}>یادگیری با جعبه لایتنر</p>

      {error && <div className={styles.error}>{error}</div>}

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

      <Button
        variant="outline"
        onClick={handleGoogleLogin}
        className={styles.google_btn}
      >
        ورود با حساب گوگل
      </Button>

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
