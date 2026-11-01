import { Outlet, useLocation } from 'react-router-dom';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import Sidebar from './Sidebar';
import BottomNav from './BottomNav';
import PageHeader from './PageHeader';
import styles from './Layout.module.css';

export default function Layout() {
  const { pathname } = useLocation();
  const isDesktop = useMediaQuery('(min-width: 900px)');
  return (
    <div className={styles.layout}>
      {isDesktop && <Sidebar />}
      <div className={styles.mainArea}>
        <PageHeader />
        <main className={`${styles.content} ${pathname === '/' ? styles.deckContent : ''}`}>
          <Outlet />
        </main>
      </div>
      {!isDesktop && <BottomNav />}
    </div>
  );
}
