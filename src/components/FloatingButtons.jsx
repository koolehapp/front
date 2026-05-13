import { useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { ThemeContext } from '../contexts/ThemeContext';
import styles from './FloatingButtons.module.css';

export default function FloatingButtons() {
  const { theme, toggleTheme } = useContext(ThemeContext);
  const navigate = useNavigate();

  return (
    <>
      <button 
        className={styles.themeBtn}
        onClick={toggleTheme}
        aria-label="تغییر تم"
      >
        {theme === 'light' ? '🌙' : '☀️'}
      </button>
      
      <button 
        className={styles.feedbackBtn}
        onClick={() => {/* باز کردن مودال بازخورد */}}
        aria-label="ارسال بازخورد"
      >
        💬
      </button>
      
      <button 
        className={styles.fab}
        onClick={() => navigate('/deck/new')}
        aria-label="ساخت دسته کارت"
      >
        +
      </button>
    </>
  );
}