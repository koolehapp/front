import { useState, useContext, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../../contexts/AuthContext';
import { useToast } from '../../hooks/useToast';
import Button from '../../components/Button/Button';
import Input from '../../components/Input/Input';
import styles from './Login.module.css';

const GOOGLE_AUTH_URL = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${
  import.meta.env.VITE_GOOGLE_CLIENT_ID
}&redirect_uri=${window.location.origin}/login/&response_type=code&scope=openid%20email%20profile&access_type=offline`.replace(/\s/g, '');

export default function Login() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  const { login, loginWithGoogle } = useContext(AuthContext);
  const { showToast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    // بررسی وجود کد گوگل در URL
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    
    if (code) {
      handleGoogleCallback(code);
    }
  }, []);

  const handleGoogleCallback = async (code) => {
    setLoading(true);
    try {
      const result = await loginWithGoogle(code);
      if (result.success) {
        showToast('ورود با گوگل موفق بود', 'success');
        navigate('/');
      } else {
        setError(result.error);
      }
    } catch (err) {
      setError('خطا در ورود با گوگل');
    } finally {
      setLoading(false);
    }
  };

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
    } catch (err) {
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
      <p className={styles.subtitle}>یادگیری زبان با جعبه لایتنر</p>
      
      {error && <div className={styles.error}>{error}</div>}
      
      <form onSubmit={handleSubmit} className={styles.form}>
        <Input
          placeholder="نام کاربری یا ایمیل"
          value={username}
          className={styles.input}
          onChange={(e) => setUsername(e.target.value)}
          required
        />
        <Input
          type="password"
          placeholder="رمز عبور"
          value={password}
          className={styles.input}
          onChange={(e) => setPassword(e.target.value)}
          required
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
        <a href="#" className={styles.link} onClick={(e) => e.preventDefault()}>
          فراموشی رمز
        </a>
        &nbsp; · &nbsp;
        <a href="#" className={styles.link} onClick={(e) => e.preventDefault()}>
          ثبت‌نام
        </a>
      </div>
    </div>
  );
}
