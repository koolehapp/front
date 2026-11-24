import { useCallback, useContext, useEffect, useState, useRef } from 'react';
import { AuthContext } from '../../contexts/auth-context';
import { useToast } from '../../hooks/useToast';
import { backendApi } from '../../services/backendApi';
import Button from '../../components/Button/Button';
import ButtonLink from '../../components/Button/ButtonLink';
import styles from './ResourcesPage.module.css';

const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;
const rows = (data) => (Array.isArray(data) ? data : data?.results || []);

export default function ResourcesPage() {
  const { user } = useContext(AuthContext);
  const { showToast } = useToast();
  const [resources, setResources] = useState([]);
  const [groups, setGroups] = useState([]);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [query, setQuery] = useState({});
  const [filters, setFilters] = useState({ resource_type: '', visibility: '', group: '', owned: false });
  const [error, setError] = useState('');
  const requestId = useRef(0);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(null);
  const [form, setForm] = useState({
    title: '', description: '', source: '', visibility: 'private', group: '', file: null,
  });

  const fetchResources = useCallback(async (nextPage = 1, filters = {}, append = false) => {
    const id = ++requestId.current;
    setLoading(true);
    setError('');
    try {
      const data = await backendApi.resources.list({ ...filters, page: nextPage, page_size: 25 });
      if (id !== requestId.current) return;
      const results = rows(data);
      setResources((current) => append ? [...current, ...results] : results);
      setCount(data?.count ?? results.length);
      setPage(nextPage);
    } catch (error) {
      if (id === requestId.current) setError(error.message);
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Start the external API load on mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchResources();
    backendApi.groups.list()
      .then((data) => setGroups(rows(data).filter((group) => group.is_member)))
      .catch((error) => showToast(error.message, 'error'));
  }, [fetchResources, showToast]);

  const upload = async (event) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    if (!form.file) {
      showToast('یک فایل انتخاب کنید', 'error');
      return;
    }
    if (form.file.size > MAX_UPLOAD_BYTES) {
      showToast('حجم فایل باید حداکثر ۲۰ مگابایت باشد', 'error');
      return;
    }
    const payload = new FormData();
    payload.append('title', form.title.trim());
    payload.append('description', form.description.trim());
    payload.append('source', form.source.trim());
    payload.append('visibility', form.visibility);
    if (form.visibility === 'group' && form.group) payload.append('group', form.group);
    payload.append('file', form.file);

    setWorking('upload');
    try {
      await backendApi.resources.create(payload);
      showToast('منبع بارگذاری شد', 'success');
      setForm({ title: '', description: '', source: '', visibility: 'private', group: '', file: null });
      formElement.reset();
      await fetchResources(1, query);
    } catch (error) {
      showToast(error.message, 'error');
    } finally {
      setWorking(null);
    }
  };

  const applyFilters = (event) => {
    event.preventDefault();
    const nextQuery = { ...filters, search: searchInput.trim(), owned: filters.owned ? 'true' : '' };
    setQuery(nextQuery);
    fetchResources(1, nextQuery);
  };

  const download = async (resource) => {
    setWorking('download-' + resource.id);
    try {
      const blob = await backendApi.resources.download(resource.id);
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = resource.original_filename || resource.title;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch (error) {
      showToast(error.message, 'error');
    } finally {
      setWorking(null);
    }
  };

  const updateResource = async (resource, data) => {
    setWorking('resource-' + resource.id);
    try {
      await backendApi.resources.partialUpdate(resource.id, data);
      showToast('اطلاعات منبع ذخیره شد', 'success');
      await fetchResources(1, query);
    } catch (error) {
      showToast(error.message, 'error');
    } finally {
      setWorking(null);
    }
  };

  const deleteResource = async (resource) => {
    if (!window.confirm('این منبع حذف شود؟')) return;
    setWorking('resource-' + resource.id);
    try {
      await backendApi.resources.destroy(resource.id);
      showToast('منبع حذف شد', 'success');
      await fetchResources(1, query);
    } catch (error) {
      showToast(error.message, 'error');
    } finally {
      setWorking(null);
    }
  };

  const setSharing = (resource, value) => {
    if (value === 'private') {
      updateResource(resource, { visibility: 'private', group: null });
      return;
    }
    updateResource(resource, { visibility: 'group', group: Number(value.slice(6)) });
  };

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <div>
          <h2>منابع آموزشی</h2>
          <p>فایل‌های PDF و تصویر را خصوصی نگه دارید یا با اعضای یکی از گروه‌ها به اشتراک بگذارید.</p>
        </div>
      </header>

      <section className={styles.panel}>
        <h3>بارگذاری منبع</h3>
        <form onSubmit={upload} className={styles.uploadForm}>
          <label>
            عنوان
            <input value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} maxLength={200} required />
          </label>
          <label>
            توضیحات
            <textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} maxLength={5000} rows={3} />
          </label>
          <label>
            لینک منبع (اختیاری)
            <input type="url" value={form.source} onChange={(event) => setForm({ ...form, source: event.target.value })} maxLength={2000} />
          </label>
          <div className={styles.inlineFields}>
            <label>
              دسترسی
              <select value={form.visibility} onChange={(event) => setForm({ ...form, visibility: event.target.value, group: '' })}>
                <option value="private">خصوصی</option>
                <option value="group">اشتراک با گروه</option>
              </select>
            </label>
            {form.visibility === 'group' && (
              <label>
                گروه
                <select value={form.group} onChange={(event) => setForm({ ...form, group: event.target.value })} required>
                  <option value="">انتخاب گروه</option>
                  {groups.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}
                </select>
              </label>
            )}
          </div>
          <label>
            فایل (PDF، JPEG، PNG یا WebP؛ حداکثر ۲۰ مگابایت)
            <input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp" onChange={(event) => setForm({ ...form, file: event.target.files?.[0] || null })} required />
          </label>
          <Button type="submit" fullWidth={false} loading={working === 'upload'}>بارگذاری</Button>
        </form>
      </section>

      <section className={styles.library}>
        <div className={styles.libraryHeader}>
          <h3>کتابخانه ({count})</h3>
          <form onSubmit={applyFilters} className={styles.searchForm}>
            <input value={searchInput} onChange={(event) => setSearchInput(event.target.value)} placeholder="جست‌وجوی عنوان یا توضیحات" />
            <label>نوع منبع<select value={filters.resource_type} onChange={(e) => setFilters({ ...filters, resource_type: e.target.value })}><option value="">همه انواع</option><option value="pdf">PDF</option><option value="image">تصویر</option></select></label>
            <label>سطح دسترسی<select value={filters.visibility} onChange={(e) => setFilters({ ...filters, visibility: e.target.value })}><option value="">همه دسترسی‌ها</option><option value="private">خصوصی</option><option value="group">گروهی</option></select></label>
            <label>گروه<select value={filters.group} onChange={(e) => setFilters({ ...filters, group: e.target.value })}><option value="">همه گروه‌ها</option>{groups.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}</select></label>
            <label className={styles.checkbox}><input type="checkbox" checked={filters.owned} onChange={(e) => setFilters({ ...filters, owned: e.target.checked })} />فقط منابع من</label>
            <Button size="sm" fullWidth={false}>اعمال فیلتر</Button>
          </form>
        </div>

        {error && <div role="alert" className={styles.empty}>{error}<Button variant="outline" onClick={() => fetchResources(1, query)}>تلاش دوباره</Button></div>}
        {resources.length === 0 && !loading && !error && <p className={styles.empty}>هنوز منبعی در دسترس نیست.</p>}
        <div className={styles.grid}>
          {resources.map((resource) => {
            const owned = Boolean(user?.username && resource.owner === user.username);
            const sharingValue = resource.visibility === 'private' ? 'private' : 'group:' + resource.group;
            return (
              <article className={styles.card} key={resource.id}>
                <div className={styles.cardHeading}>
                  <div>
                    <h4>{resource.title}</h4>
                    <small>{resource.resource_type === 'pdf' ? 'PDF' : 'تصویر'} · {resource.owner}</small>
                  </div>
                  <Button size="sm" fullWidth={false} loading={working === 'download-' + resource.id} onClick={() => download(resource)}>دریافت فایل</Button>
                </div>
                {resource.resource_type === 'image' && <ImagePreview resource={resource} />}
                {resource.description && <p>{resource.description}</p>}
                {resource.source && <ButtonLink href={resource.source} target="_blank" rel="noreferrer">مشاهده منبع</ButtonLink>}
                {owned && (
                  <details className={styles.management}>
                    <summary>مدیریت منبع</summary>
                    <form onSubmit={(event) => { event.preventDefault(); const data = new FormData(event.currentTarget); updateResource(resource, { title: data.get('title'), description: data.get('description'), source: data.get('source') }); }}>
                      <label>عنوان<input name="title" defaultValue={resource.title} maxLength={200} required /></label>
                      <label>توضیحات<textarea name="description" defaultValue={resource.description} maxLength={5000} rows={2} /></label>
                      <label>لینک منبع<input name="source" type="url" defaultValue={resource.source} maxLength={2000} /></label>
                      <Button size="sm" fullWidth={false} loading={working === 'resource-' + resource.id}>ذخیره</Button>
                    </form>
                    <label>
                      اشتراک‌گذاری
                      <select value={sharingValue} onChange={(event) => setSharing(resource, event.target.value)} disabled={working === 'resource-' + resource.id}>
                        <option value="private">خصوصی</option>
                        {groups.map((group) => <option key={group.id} value={'group:' + group.id}>گروه: {group.name}</option>)}
                      </select>
                    </label>
                    <Button size="sm" variant="danger" fullWidth={false} loading={working === 'resource-' + resource.id} onClick={() => deleteResource(resource)}>حذف منبع</Button>
                  </details>
                )}
              </article>
            );
          })}
        </div>
        {loading && <p className={styles.empty}>در حال بارگذاری...</p>}
        {!loading && resources.length < count && (
          <Button variant="outline" fullWidth={false} onClick={() => fetchResources(page + 1, query, true)}>منابع بیشتر</Button>
        )}
      </section>
    </div>
  );
}


function ImagePreview({ resource }) {
  const [url, setUrl] = useState('');
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!open) return;
    let active = true;
    let objectUrl;
    backendApi.resources.download(resource.id, true).then((blob) => {
      if (!active) return;
      objectUrl = URL.createObjectURL(blob);
      setUrl(objectUrl);
    }).catch((err) => { if (active) setError(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [open, resource.id]);
  return <div>
    <Button variant="outline" size="sm" fullWidth={false} onClick={() => { setOpen(!open); setUrl(''); setError(''); setLoading(!open); }}>{open ? 'بستن پیش‌نمایش' : 'پیش‌نمایش تصویر'}</Button>
    {open && <div className={styles.preview}>
      {loading && <p role="status">در حال دریافت تصویر...</p>}
      {error && <p role="alert">{error}</p>}
      {url && <img src={url} alt={resource.title} onError={() => setError('نمایش تصویر ناموفق بود؛ فایل را دریافت کنید.')} />}
    </div>}
  </div>;
}
