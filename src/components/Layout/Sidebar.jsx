import { NavLink, useNavigate } from 'react-router-dom';
import { useContext } from 'react';
import { ThemeContext } from '../../contexts/theme-context';
import { AuthContext } from '../../contexts/auth-context';
import styles from './Sidebar.module.css';

export default function Sidebar() {
  const { theme, toggleTheme } = useContext(ThemeContext);
  const { logout } = useContext(AuthContext);
  const navigate = useNavigate();
  const handleLogout = () => { logout(); navigate('/login'); };
  return (
    <aside className={styles.sidebar}>
      <div className={styles.logo}>Kooleh</div>
      <nav className={styles.nav}>
        <NavLink to="/" className={({ isActive }) => `${styles.link} ${isActive ? styles.active : ''}`}>🏠 خانه</NavLink>
        <NavLink to="/groups" className={({ isActive }) => `${styles.link} ${isActive ? styles.active : ''}`}>👥 گروه‌ها</NavLink>
        <NavLink to="/resources" className={({ isActive }) => `${styles.link} ${isActive ? styles.active : ''}`}>📚 منابع</NavLink>
        <NavLink to="/assignments" className={({ isActive }) => `${styles.link} ${isActive ? styles.active : ''}`}>📋 کارهای کلاس</NavLink>
        <NavLink to="/profile" className={({ isActive }) => `${styles.link} ${isActive ? styles.active : ''}`}>👤 پروفایل</NavLink>
        <button onClick={toggleTheme} className={styles.themeBtn}>{theme === 'light' ? '🌙 تم تاریک' : '☀️ تم روشن'}</button>
        <button onClick={handleLogout} className={styles.logoutBtn}>🚪 خروج</button>
      </nav>
    </aside>
  );
}
