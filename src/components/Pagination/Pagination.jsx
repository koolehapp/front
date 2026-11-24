import Button from '../Button/Button';
export default function Pagination({ data, page, onChange, disabled = false }) {
  if (!data || Array.isArray(data) || (!data.next && !data.previous)) return null;
  return <nav className="pagination" aria-label="صفحه‌بندی">
    <Button fullWidth={false} size="sm" variant="outline" disabled={disabled || !data.previous} onClick={() => onChange(Math.max(1, page - 1))}>قبلی</Button>
    <span aria-live="polite">صفحهٔ {page.toLocaleString('fa-IR')} · {data.count.toLocaleString('fa-IR')} مورد</span>
    <Button fullWidth={false} size="sm" variant="outline" disabled={disabled || !data.next} onClick={() => onChange(page + 1)}>بعدی</Button>
  </nav>;
}
