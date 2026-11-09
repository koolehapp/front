import { useContext, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { AuthContext } from '../../contexts/auth-context';
import { useToast } from '../../hooks/useToast';
import Button from '../../components/Button/Button';
import { backendApi } from '../../services/backendApi';
import StudyPreferences from '../../components/StudyPreferences/StudyPreferences';
import styles from './ProfilePage.module.css';

export default function ProfilePage() {
  const location = useLocation();
  const { user, updateUser } = useContext(AuthContext);
  const { showToast } = useToast();
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ username: user?.username || '', name: user?.name || '', email: user?.email || '' });

  const handleSave = async () => {
    setLoading(true);
    try {
      const updated = await backendApi.profile.updateMe({
        username: form.username,
        name: form.name,
      });
      if (updateUser) updateUser(updated);
      showToast('پروفایل به‌روز شد', 'success');
      if (form.email !== (user?.email || '')) {
        showToast('ایمیل در API فعلی قابل ذخیره نیست', 'error');
      }
      setEditing(false);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.avatarLarge}>{user?.username?.[0]?.toUpperCase() || 'U'}</div>
      {editing ? (
        <div className={styles.editForm}>
          <input type="text" value={form.username} onChange={e => setForm({...form, username: e.target.value})} placeholder="نام کاربری" />
          <input type="text" value={form.name} onChange={e => setForm({...form, name: e.target.value})} placeholder="نام نمایشی" />
          <input type="email" value={form.email} onChange={e => setForm({...form, email: e.target.value})} placeholder="ایمیل" />
          <div className={styles.actions}>
            <Button onClick={handleSave} disabled={loading} loading={loading}>ذخیره</Button>
            <Button variant="outline" onClick={() => setEditing(false)}>انصراف</Button>
          </div>
        </div>
      ) : (
        <div className={styles.info}>
          <p><strong>نام کاربری:</strong> {user?.username}</p>
          <p><strong>نام نمایشی:</strong> {user?.name || 'ثبت نشده'}</p>
          <p><strong>ایمیل:</strong> {user?.email || 'این API ایمیل را ارائه نمی‌کند'}</p>
          <Button onClick={() => setEditing(true)}>ویرایش پروفایل</Button>
        </div>
      )}
      <StudyPreferences key={location.hash} />
    </div>
  );
}
