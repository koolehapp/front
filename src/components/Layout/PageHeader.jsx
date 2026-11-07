import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import styles from './PageHeader.module.css';
const titles = { '/': 'دسته کارت‌های من', '/decks': 'دسته‌های مطالعه', '/groups': 'کلاس‌ها', '/resources': 'منابع آموزشی', '/assignments': 'کارهای کلاس', '/profile': 'پروفایل من' };
export default function PageHeader() {
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  return <header className={styles.header}>
    <h1 className={styles.title}>{pathname === '/' ? <details className={styles.viewMenu} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false; }} onKeyDown={(event) => { if (event.key === 'Escape') { event.currentTarget.open = false; event.currentTarget.querySelector('summary').focus(); } }}>
      <summary>دسته کارت‌های من<span aria-hidden="true">⌄</span></summary><div className={styles.viewOptions}><Link to="/decks">همهٔ دسته‌ها</Link><Link to="/decks?visibility=public">دسته‌های عمومی</Link></div>
    </details> : titles[pathname] || 'کلاس'}</h1>
    {pathname === '/' && <form className={styles.search} role="search" aria-label="جست‌وجوی دسته‌ها" onSubmit={(e) => { e.preventDefault(); const term = new FormData(e.currentTarget).get('search').trim(); navigate(`/decks?${new URLSearchParams({ search: term })}`); }}>
      <input name="search" defaultValue={params.get('search') || ''} type="search" placeholder="جست‌وجوی دسته…" aria-label="جست‌وجوی دسته" /><button type="submit" aria-label="جست‌وجو"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 4 4" /></svg></button>
    </form>}
  </header>;
}
