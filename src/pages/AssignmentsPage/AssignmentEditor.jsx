import { useCallback, useEffect, useRef, useState } from 'react';
import { backendApi } from '../../services/backendApi';
import { useRemote } from '../../hooks/useRemote';
import { allPages } from '../../utils/pagination';
import { errorMessage } from '../../utils/errors';
import { assignmentErrors, assignmentForm, assignmentKinds, assignmentPayload } from '../../utils/assignmentForm';
import { assignmentsChanged } from '../../state/assignments';
import Button from '../../components/Button/Button';
import styles from './AssignmentsPage.module.css';

export default function AssignmentEditor({ task, groups, initialGroup, onClose, onSaved, onAccessLost }) {
  const timezone = groups.find((group) => String(group.id) === String(task?.group || initialGroup))?.timezone || 'Asia/Tehran';
  const [form, setForm] = useState(() => assignmentForm(task, initialGroup, timezone));
  const [working, setWorking] = useState(false);
  const [failure, setFailure] = useState(null);
  const [fields, setFields] = useState({});
  const locked = useRef(false);
  const alive = useRef(true);
  const dialogRef = useRef(null);
  const errorRef = useRef(null);
  const currentGroup = groups.find((group) => String(group.id) === String(form.group));
  const loadSubjects = useCallback(() => form.group ? allPages(backendApi.subjects.list, { group: form.group }) : Promise.resolve([]), [form.group]);
  const { data: subjects, loading, error: subjectError, refresh } = useRemote(loadSubjects);

  useEffect(() => {
    alive.current = true;
    const dialog = dialogRef.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.showModal();
    return () => { alive.current = false; dialog.close(); document.body.style.overflow = previousOverflow; };
  }, []);

  const update = (name, value) => {
    setForm((current) => ({ ...current, [name]: value, ...(name === 'group' ? { subject: '' } : {}) }));
    setFields((current) => ({ ...current, [name]: undefined, ...(name === 'group' ? { subject: undefined } : {}) }));
  };
  const fieldProps = (name) => ({
    id: `assignment-${name}`, value: form[name], disabled: working,
    'aria-invalid': Boolean(fields[name]),
    'aria-describedby': [fields[name] ? `assignment-${name}-error` : '', name === 'due_date' ? 'assignment-date-hint' : '', name === 'due_time' ? 'assignment-time-hint' : ''].filter(Boolean).join(' ') || undefined,
    onChange: (event) => update(name, event.target.value),
  });
  const fieldError = (name) => fields[name] && <p id={`assignment-${name}-error`} className={styles.fieldError}>{fields[name]}</p>;
  const submit = async (event) => {
    event.preventDefault();
    if (locked.current) return;
    setFailure(null); setFields({});
    try {
      const payload = assignmentPayload(form, task, currentGroup?.timezone || 'Asia/Tehran');
      if (!currentGroup?.is_member) throw Object.assign(new Error('یک کلاس با عضویت فعال انتخاب کنید.'), { fields: { group: 'عضویت شما در کلاس لازم است.' } });
      if (loading || subjectError) throw new Error('ابتدا فهرست درس‌های کلاس را دریافت کنید.');
      if (payload.subject !== null && !subjects?.some((subject) => subject.id === payload.subject && String(subject.group) === String(form.group) && (!subject.is_archived || subject.id === task?.subject))) {
        throw Object.assign(new Error('درس انتخاب‌شده در دسترس نیست.'), { fields: { subject: 'یک درس فعال از همین کلاس انتخاب کنید.' } });
      }
      locked.current = true; setWorking(true);
      const saved = task ? await backendApi.assignments.partialUpdate(task.id, payload) : await backendApi.assignments.create(payload);
      assignmentsChanged();
      if (alive.current) onSaved(saved);
    } catch (error) {
      if (!alive.current) return;
      setFailure(error); setFields(assignmentErrors(error));
      requestAnimationFrame(() => errorRef.current?.focus());
      if ([403, 404].includes(error.status)) onAccessLost?.(error);
    } finally {
      locked.current = false;
      if (alive.current) setWorking(false);
    }
  };

  return <dialog ref={dialogRef} className={styles.editor} aria-labelledby="assignment-editor-title" dir="rtl"
    onCancel={(event) => { event.preventDefault(); if (!locked.current) onClose(); }}
    onClick={(event) => {
      if (event.target !== event.currentTarget || locked.current) return;
      const rect = event.currentTarget.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) onClose();
    }}>
    <h2 id="assignment-editor-title">{task ? 'ویرایش کار کلاس' : 'کار جدید کلاس'}</h2>
    {!task && <p className={styles.hint}>کار جدید به صورت پیش‌نویس ذخیره می‌شود؛ سپس می‌توانید آن را برای تأیید بفرستید.</p>}
    <form noValidate onSubmit={submit} className={styles.form}>
      {failure && <div role="alert" ref={errorRef} tabIndex={-1} className={styles.errorBox}>
        <p>{errorMessage(failure)}</p>
        {Object.entries(fields).filter(([, message]) => message).map(([name, message]) => <p key={name}><a href={`#assignment-${name}`}>{message}</a></p>)}
      </div>}
      <div className={styles.formGroup}>
        <label htmlFor="assignment-group">کلاس</label>
        <select {...fieldProps('group')} disabled={working || Boolean(task)} required>
          <option value="">انتخاب کلاس</option>
          {groups.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}
        </select>{fieldError('group')}
      </div>
      <div className={styles.formGroup}>
        <label htmlFor="assignment-title">عنوان</label>
        <input {...fieldProps('title')} maxLength={200} required />{fieldError('title')}
      </div>
      <div className={styles.formRow}>
        <div className={styles.formGroup}>
          <label htmlFor="assignment-kind">نوع کار</label>
          <select {...fieldProps('kind')}>{Object.entries(assignmentKinds).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>{fieldError('kind')}
        </div>
        <div className={styles.formGroup}>
          <label htmlFor="assignment-subject">درس (اختیاری)</label>
          <select {...fieldProps('subject')} disabled={working || !form.group || loading || Boolean(subjectError)}>
            <option value="">بدون درس</option>
            {(subjects || []).filter((subject) => !subject.is_archived || subject.id === task?.subject).map((subject) => <option key={subject.id} value={subject.id} disabled={subject.is_archived}>{subject.name}{subject.is_archived ? ' (بایگانی‌شده)' : ''}</option>)}
          </select>{fieldError('subject')}
        </div>
      </div>
      {form.group && loading && <p role="status">در حال دریافت درس‌ها…</p>}
      {subjectError && <div role="alert">{errorMessage(subjectError)}<Button fullWidth={false} size="sm" disabled={working} onClick={refresh}>دریافت دوبارهٔ درس‌ها</Button></div>}
      <div className={styles.formGroup}>
        <label htmlFor="assignment-description">توضیحات (اختیاری)</label>
        <textarea {...fieldProps('description')} rows={4} />{fieldError('description')}
      </div>
      <div className={styles.formRow}>
        <div className={styles.formGroup}>
          <label htmlFor="assignment-due_date">تاریخ شمسی موعد (اختیاری)</label>
          <input {...fieldProps('due_date')} dir="ltr" type="text" inputMode="text" placeholder="۱۴۰۵/۰۸/۱۷" maxLength={10} />
          <p id="assignment-date-hint" className={styles.hint}>سال/ماه/روز؛ خالی یعنی بدون موعد.</p>{fieldError('due_date')}
        </div>
        <div className={styles.formGroup}>
          <label htmlFor="assignment-due_time">ساعت موعد (اختیاری)</label>
          <input {...fieldProps('due_time')} dir="ltr" type="text" inputMode="text" placeholder="۱۴:۳۰" />
          <p id="assignment-time-hint" className={styles.hint}>به وقت کلاس ({currentGroup?.timezone || 'Asia/Tehran'})؛ بدون ساعت، مهلت تا پایان روز است.</p>{fieldError('due_time')}
        </div>
      </div>
      {task?.ends_at && !task.due_date && <p className={styles.hint}>موعد قبلی با دقت اصلی حفظ می‌شود؛ تنها با تغییر تاریخ یا ساعت به قالب جدید تبدیل خواهد شد.</p>}
      <div className={styles.modalActions}>
        <Button type="submit" loading={working} disabled={loading || Boolean(subjectError) || !currentGroup}>ذخیرهٔ {task ? 'تغییرات' : 'پیش‌نویس'}</Button>
        <Button variant="outline" disabled={working} onClick={onClose}>انصراف</Button>
      </div>
    </form>
  </dialog>;
}
