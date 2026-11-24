import { useCallback, useContext, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { AuthContext } from '../../contexts/auth-context';
import { backendApi } from '../../services/backendApi';
import { useRemote } from '../../hooks/useRemote';
import { allPages, rows, pageNumber } from '../../utils/pagination';
import { errorMessage } from '../../utils/errors';
import DeckCard from '../../components/DeckCard/DeckCard';
import Pagination from '../../components/Pagination/Pagination';
import Button from '../../components/Button/Button';
import ButtonLink from '../../components/Button/ButtonLink';
import Loader from '../../components/Loader/Loader';
import styles from '../DashboardHome/DashboardHome.module.css';

export default function DecksPage({ fixedGroup }) {
  const location = useLocation();
  const { user } = useContext(AuthContext);
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get('search') || '');
  const group = fixedGroup ? String(fixedGroup.id) : params.get('group') || '';
  const subject = params.get('subject') || '';
  const visibility = params.get('visibility') || '';
  const status = params.get('publication_status') || '';
  const category = params.get('category') || '';
  const term = params.get('search') || '';
  const page = pageNumber(params.get('page'));
  const loadGroups = useCallback(() => fixedGroup ? Promise.resolve([fixedGroup]) : backendApi.groups.list(), [fixedGroup]);
  const { data: groupData, error: groupError, refresh: retryGroups } = useRemote(loadGroups);
  const loadCategories = useCallback(() => allPages(backendApi.categories.list), []);
  const { data: categories, error: categoryError, refresh: retryCategories } = useRemote(loadCategories);
  const groups = fixedGroup ? [fixedGroup] : rows(groupData).filter((item) => item.is_member);
  const loadSubjects = useCallback(() => group ? allPages(backendApi.subjects.list, { group }) : Promise.resolve([]), [group]);
  const { data: subjects, error: subjectError, refresh: retrySubjects } = useRemote(loadSubjects);
  const load = useCallback(async () => {
    const query = { group, subject, visibility, publication_status: status, search: term };
    if (!category) return backendApi.decks.list({ ...query, page });
    // The category action is unpaginated; intersect complete results before paging.
    const [related, decks] = await Promise.all([backendApi.categories.decks(category), allPages(backendApi.decks.list, query)]);
    const codes = new Set(rows(related).map((item) => item.code));
    const filtered = decks.filter((item) => codes.has(item.code));
    return { count: filtered.length, results: filtered.slice((page - 1) * 20, page * 20), previous: page > 1, next: page * 20 < filtered.length };
  }, [group, subject, visibility, status, term, page, category]);
  const { data, loading, error, refresh } = useRemote(load);
  const change = (name, value) => {
    const next = new URLSearchParams(params); next.delete('page');
    if (name === 'group') next.delete('subject');
    if (value) next.set(name, value); else next.delete(name);
    setParams(next);
  };
  return <div className={styles.container}>
    <div className="inline-actions"><h2>{fixedGroup ? 'دسته‌های کلاس' : 'دسته‌های مطالعه'}</h2>{fixedGroup ?
      <Link className={styles.createDeck} aria-label="ساخت دسته" title="ساخت دسته" to={`/deck/new?group=${group}`} state={{ backgroundLocation: location }}>＋</Link> :
      <ButtonLink to={`/deck/new${group ? `?group=${group}` : ''}`} state={{ backgroundLocation: location }}>ساخت دسته</ButtonLink>}</div>
    <form role="search" className="filters" onSubmit={(e) => { e.preventDefault(); change('search', search.trim()); }}>
      <label>جست‌وجو<input value={search} onChange={(e) => setSearch(e.target.value)} type="search" /></label>
      <Button type="submit" size="sm" fullWidth={false}>جست‌وجو</Button>
    </form>
    <div className="filters">
      {!fixedGroup && <label>کلاس<select value={group} onChange={(e) => change('group', e.target.value)}><option value="">همهٔ کلاس‌ها</option>{groups.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
      <label>درس<select value={subject} disabled={!group || Boolean(subjectError)} onChange={(e) => change('subject', e.target.value)}><option value="">همهٔ درس‌ها</option>{rows(subjects).map((item) => <option key={item.id} value={item.id}>{item.name}{item.is_archived ? ' (بایگانی)' : ''}</option>)}</select></label>
      <label>مقصد<select value={visibility} onChange={(e) => change('visibility', e.target.value)}><option value="">همه</option><option value="personal">شخصی</option><option value="class">کلاسی</option><option value="public">عمومی</option></select></label>
      <label>انتشار<select value={status} onChange={(e) => change('publication_status', e.target.value)}><option value="">همه</option><option value="draft">پیش‌نویس</option><option value="pending">در انتظار تأیید</option><option value="published">منتشرشده</option><option value="rejected">ردشده</option></select></label>
      <label>برچسب موضوعی<select value={category} onChange={(e) => change('category', e.target.value)}><option value="">همهٔ برچسب‌ها</option>{(categories || []).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      {category && <Button size="sm" variant="outline" fullWidth={false} onClick={() => change('category', '')}>حذف برچسب موضوعی</Button>}
    </div>
    {(groupError || subjectError || categoryError) && <div role="alert">{errorMessage(groupError || subjectError || categoryError)}<Button size="sm" variant="outline" fullWidth={false} onClick={() => { retryGroups(); retryCategories(); retrySubjects(); }}>تلاش دوباره برای فیلترها</Button></div>}
    {loading ? <Loader /> : error ? <div role="alert" className={styles.emptyState}>{errorMessage(error)}<Button onClick={refresh}>تلاش دوباره</Button></div> : <>
      {!rows(data).length ? <p className={styles.emptyState}>دسته‌ای با این مشخصات پیدا نشد.</p> : <div className={styles.deckGrid}>{rows(data).map((deck) => <DeckCard key={`${user.username}:${deck.code}`} deck={deck} group={groups.find((item) => item.id === deck.group)} onChange={refresh} />)}</div>}
      <Pagination data={data} page={page} onChange={(value) => { const next = new URLSearchParams(params); next.set('page', value); setParams(next); }} />
    </>}
  </div>;
}
