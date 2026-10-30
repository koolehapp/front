import { useContext } from 'react';
import { useLocation } from 'react-router-dom';
import { AuthContext } from '../../contexts/AuthContext';
import styles from './PageHeader.module.css';

const titles = { '/': 'دسته کارت‌های من', '/groups': 'گروه‌ها', '/resources': 'منابع آموزشی', '/assignments': 'تکالیف', '/profile': 'پروفایل من', '/study': 'مرور' };
export default function PageHeader() {
  const { pathname } = useLocation();
  const { user } = useContext(AuthContext);
  const title = titles[pathname] || 'داشبورد';
  return (
    <header className={styles.header}>
      <h1 className={styles.title}>{title}</h1>
      <div className={styles.user}>
        <span className={styles.name}>{user?.username || 'کاربر'}</span>
        <div className={styles.avatar}>{user?.username?.[0]?.toUpperCase() || 'U'}</div>
      </div>
    </header>
  );
}
