import { useEffect, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { backendApi } from '../../services/backendApi';
import { rows } from '../../utils/access';
import styles from './PageHeader.module.css';

const titles = { '/': 'دسته کارت‌های من', '/groups': 'گروه‌ها', '/resources': 'منابع آموزشی', '/assignments': 'تکالیف', '/profile': 'پروفایل من', '/study': 'مرور' };

function HomeSearch() {
  const [params, setParams] = useSearchParams();
  const [categories, setCategories] = useState([]);
  const [categoryError, setCategoryError] = useState('');
  const discover = params.get('view') === 'discover';
  const search = params.get('search') || '';
  const category = params.get('category') || '';

  useEffect(() => {
    if (!discover) return;
    let active = true;
    backendApi.categories.list().then((data) => {
      if (active) { setCategories(rows(data)); setCategoryError(''); }
    }).catch(() => { if (active) setCategoryError('دریافت دسته‌بندی‌ها ناموفق بود'); });
    return () => { active = false; };
  }, [discover]);

  const submit = (event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const next = new URLSearchParams(params);
    const value = data.get('search').trim();
    if (value) next.set('search', value);
    else next.delete('search');
    setParams(next);
  };

  return (
    <form className={styles.search} role="search" aria-label="جست‌وجوی دسته‌ها" onSubmit={submit}>
      <input key={search} name="search" type="search" defaultValue={search} placeholder="جست‌وجوی دسته…" aria-label="جست‌وجوی دسته" />
      {discover && <select
        aria-label="دسته‌بندی"
        title={categoryError || 'دسته‌بندی'}
        value={category}
        onChange={(event) => {
          const next = new URLSearchParams(params);
          if (event.target.value) next.set('category', event.target.value);
          else next.delete('category');
          setParams(next);
        }}
      >
        <option value="">{categoryError ? 'خطا' : 'همه'}</option>
        {categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select>}
      <button type="submit" aria-label="جست‌وجو" title="جست‌وجو">
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
          <circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 4 4" />
        </svg>
      </button>
    </form>
  );
}

export default function PageHeader() {
  const { pathname } = useLocation();
  const [params, setParams] = useSearchParams();
  const discover = params.get('view') === 'discover';
  const switchView = (view, event) => {
    const next = new URLSearchParams(params);
    if (view === 'discover') next.set('view', 'discover');
    else { next.delete('view'); next.delete('category'); }
    setParams(next);
    const menu = event.currentTarget.closest('details');
    menu.open = false;
    menu.querySelector('summary').focus();
  };
  return (
    <header className={styles.header}>
      <h1 className={styles.title}>{pathname === '/' ? (
        <details className={styles.viewMenu} onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
        }} onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.currentTarget.open = false;
            event.currentTarget.querySelector('summary').focus();
          }
        }}>
          <summary>{discover ? 'دسته کارت‌های عمومی' : 'دسته کارت‌های من'}<span aria-hidden="true">⌄</span></summary>
          <div className={styles.viewOptions} role="group" aria-label="نمایش دسته‌ها">
            <button type="button" aria-pressed={!discover} onClick={(event) => switchView('mine', event)}>دسته‌های من</button>
            <button type="button" aria-pressed={discover} onClick={(event) => switchView('discover', event)}>دسته‌های عمومی</button>
          </div>
        </details>
      ) : titles[pathname] || 'داشبورد'}</h1>
      {pathname === '/' && <HomeSearch />}
    </header>
  );
}
