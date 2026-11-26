import { NavLink } from 'react-router-dom';
import { useContext } from 'react';
import { ThemeContext } from '../../contexts/theme-context';
import styles from './BottomNav.module.css';

export default function BottomNav() {
  const { theme, toggleTheme } = useContext(ThemeContext);
  return (
    <nav className={styles.bottomNav}>
      <NavLink to="/" aria-label="خانه" title="خانه" className={({ isActive }) => `${styles.item} ${isActive ? styles.active : ''}`}>🏠</NavLink>
      <NavLink to="/groups" aria-label="گروه‌ها" title="گروه‌ها" className={({ isActive }) => `${styles.item} ${isActive ? styles.active : ''}`}>👥</NavLink>
      <NavLink to="/assignments" aria-label="کارهای کلاس" title="کارهای کلاس" className={({ isActive }) => `${styles.item} ${isActive ? styles.active : ''}`}>📋</NavLink>
      <NavLink to="/profile" aria-label="پروفایل" title="پروفایل" className={({ isActive }) => `${styles.item} ${isActive ? styles.active : ''}`}>👤</NavLink>
      <button onClick={toggleTheme} aria-label="تغییر تم" title="تغییر تم" className={styles.item}>{theme === 'light' ? '🌙' : '☀️'}</button>
    </nav>
  );
}
