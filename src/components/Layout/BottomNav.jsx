import { NavLink } from 'react-router-dom';
import { useContext } from 'react';
import { ThemeContext } from '../../contexts/theme-context';
import styles from './BottomNav.module.css';

export default function BottomNav() {
  const { theme, toggleTheme } = useContext(ThemeContext);
  return (
    <nav className={styles.bottomNav}>
      <NavLink to="/" className={({ isActive }) => `${styles.item} ${isActive ? styles.active : ''}`}>🏠<span>خانه</span></NavLink>
      <NavLink to="/groups" className={({ isActive }) => `${styles.item} ${isActive ? styles.active : ''}`}>👥<span>گروه‌ها</span></NavLink>
      <NavLink to="/resources" className={({ isActive }) => `${styles.item} ${isActive ? styles.active : ''}`}>📚<span>منابع</span></NavLink>
      <NavLink to="/assignments" className={({ isActive }) => `${styles.item} ${isActive ? styles.active : ''}`}>📋<span>کارهای کلاس</span></NavLink>
      <NavLink to="/profile" className={({ isActive }) => `${styles.item} ${isActive ? styles.active : ''}`}>👤<span>پروفایل</span></NavLink>
      <button onClick={toggleTheme} className={styles.item}>{theme === 'light' ? '🌙' : '☀️'}<span>تم</span></button>
    </nav>
  );
}
