import { useContext, useState } from 'react';
import { AuthContext } from '../../contexts/AuthContext';
import { useToast } from '../../hooks/useToast';
import Button from '../../components/Button/Button';
import styles from './ProfilePage.module.css';

export default function ProfilePage() {
  const { user, updateUser } = useContext(AuthContext);
  const { showToast } = useToast();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ username: user?.username || '', email: user?.email || '' });
  const handleSave = async () => {
    try {
      showToast('پروفایل به‌روز شد', 'success');
      setEditing(false);
      if (updateUser) updateUser(form);
    } catch (err) { showToast(err.message, 'error'); }
  };
  return (
    <div className={styles.container}>
      <div className={styles.avatarLarge}>{user?.username?.[0]?.toUpperCase() || 'U'}</div>
      {editing ? (
        <div className={styles.editForm}>
          <input type="text" value={form.username} onChange={e => setForm({...form, username: e.target.value})} placeholder="نام کاربری" />
          <input type="email" value={form.email} onChange={e => setForm({...form, email: e.target.value})} placeholder="ایمیل" />
          <div className={styles.actions}><Button onClick={handleSave}>ذخیره</Button><Button variant="outline" onClick={() => setEditing(false)}>انصراف</Button></div>
        </div>
      ) : (
        <div className={styles.info}>
          <p><strong>نام کاربری:</strong> {user?.username}</p>
          <p><strong>ایمیل:</strong> {user?.email || 'ثبت نشده'}</p>
          <Button onClick={() => setEditing(true)}>ویرایش پروفایل</Button>
        </div>
      )}
    </div>
  );
}
