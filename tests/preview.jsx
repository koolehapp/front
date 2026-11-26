// Development-only visual fixture. This HTML is not a production build entry.
import axios from 'axios';
import ReactDOM from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { AuthContext } from '../src/contexts/auth-context';
import { ThemeProvider } from '../src/contexts/ThemeContext';
import { ToastProvider } from '../src/contexts/ToastContext';
import '../src/index.css';
const params = new URLSearchParams(window.location.search);
if (params.get('font') === '200') document.documentElement.style.setProperty('--font-scale', '2.3');
const group = { id: 1, name: 'کلاس آزمایشی', is_member: true, current_role: 'admin' };
const decks = [
  { code: 'sample', title: 'پرسش‌های فصل اول علوم', description: 'سؤال‌های کوتاه و متمرکز برای مرور درس', creator: 'sample', card_count: 12, visibility: 'personal', is_studying: true },
  { code: 'long', title: 'دستهٔ مطالعه با عنوان بسیار بلند برای بررسی خوانایی و شکست خط در نمایشگر کوچک', description: 'محتوای منتشرشدهٔ کلاس', creator: 'sample', card_count: 24, visibility: 'class', group: 1, group_name: group.name, publication_status: 'published' },
];
axios.defaults.adapter = async (config) => {
  const path = config.url.split('?')[0];
  let data;
  if (path === '/home/') data = { due_count: 42, review_count: 8, recall_count: 6, new_remaining: 7, decks, assignments: [{ id: 1, group: 1, title: 'تمرین فصل اول', due_date: '2026-11-10', personal_status: 'overdue' }], today: [], links: {} };
  else if (path === '/groups/') data = [group];
  else if (path === '/groups/1/schedule/day/') data = { date: '2026-11-07', timezone: 'Asia/Tehran', slots: [1, 2, 3, 4].map((period) => ({ weekday: 0, period, subject: period === 2 ? null : period, subject_name: period === 1 ? 'نام درس بسیار بلند برای آزمایش بزرگ‌نمایی و خوانایی متن فارسی' : period === 2 ? null : 'ریاضی' })) };
  else if (path === '/decks/') data = { count: 2, results: decks, next: null, previous: null };
  else if (path === '/subjects/' || path === '/categories/') data = { count: 0, results: [], next: null };
  else throw new Error('این پیش‌نمایش فقط خواندنی است.');
  return { data, status: 200, statusText: 'OK', headers: {}, config };
};
const { default: Layout } = await import('../src/components/Layout/Layout');
const { default: DashboardHome } = await import('../src/pages/DashboardHome/DashboardHome');
const { Routes, Route } = await import('react-router-dom');
const root = ReactDOM.createRoot(document.getElementById('root'));
const viewport = Number(params.get('viewport'));
if ([390, 768, 1024, 1440].includes(viewport)) {
  params.delete('viewport');
  root.render(<iframe title={`Dashboard at ${viewport}px`} src={`/tests/preview.html?${params}`}
    style={{ display: 'block', width: viewport, height: '100vh', border: 0, marginInline: 'auto' }} />);
} else {
  root.render(<MemoryRouter><ThemeProvider><AuthContext.Provider value={{ token: 'fixture', user: { username: 'sample' }, logout: () => {} }}><ToastProvider><Routes><Route element={<Layout />}><Route path="/" element={<DashboardHome />} /></Route></Routes></ToastProvider></AuthContext.Provider></ThemeProvider></MemoryRouter>);
}
