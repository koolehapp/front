import { persianDate } from './errors.js';

export const assignmentKinds = {
  homework: 'تکلیف', exam: 'امتحان', quiz: 'پرسش کلاسی', presentation: 'ارائه', other: 'سایر',
};
export const personalStatusLabels = { done: 'انجام‌شده', undone: 'انجام‌نشده', overdue: 'عقب‌افتاده' };
export const latinDigits = (value) => String(value ?? '').replace(/[۰-۹٠-٩]/g, (digit) => String(digit.charCodeAt(0) - (digit <= '٩' ? 1632 : 1776)));

const persianParts = new Intl.DateTimeFormat('en-US-u-ca-persian-nu-latn', {
  year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'UTC',
});
const dateParts = (date) => Object.fromEntries(persianParts.formatToParts(date).filter(({ type }) => ['year', 'month', 'day'].includes(type)).map(({ type, value }) => [type, Number(value)]));
const isoDay = (date) => date.toISOString().slice(0, 10);

export function toPersianInput(value) {
  if (!value) return '';
  const date = new Date(`${value}T12:00:00Z`);
  if (Number.isNaN(date.getTime()) || isoDay(date) !== value) throw new Error('تاریخ معتبر نیست.');
  const { year, month, day } = dateParts(date);
  return `${year}/${String(month).padStart(2, '0')}/${String(day).padStart(2, '0')}`;
}

// Use the platform's Persian calendar, including its leap-year rules, in both directions.
// Date-only values never pass through the browser's local timezone.
export function persianInputToISO(value) {
  const normalized = latinDigits(value).trim();
  if (!normalized) return null;
  const match = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/.exec(normalized);
  if (!match) throw new Error('تاریخ شمسی را به صورت ۱۴۰۵/۰۸/۱۷ وارد کنید.');
  const [, y, m, d] = match;
  const year = Number(y), month = Number(m), day = Number(d);
  if (year < 1000 || year > 9378 || month < 1 || month > 12 || day < 1 || day > 31) throw new Error('تاریخ شمسی معتبر نیست.');
  const start = new Date(Date.UTC(year + 621, 2, 18, 12));
  for (let offset = 0; offset < 8; offset += 1) {
    const parts = dateParts(start);
    if (parts.year === year && parts.month === 1 && parts.day === 1) {
      start.setUTCDate(start.getUTCDate() + (month <= 6 ? (month - 1) * 31 : 186 + (month - 7) * 30) + day - 1);
      const actual = dateParts(start);
      if (actual.year !== year || actual.month !== month || actual.day !== day) break;
      return isoDay(start);
    }
    start.setUTCDate(start.getUTCDate() + 1);
  }
  throw new Error('این روز در تقویم شمسی وجود ندارد.');
}

export function legacyDeadlineParts(value, timezone = 'Asia/Tehran') {
  if (!value) return { date: '', time: '' };
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA-u-ca-gregory-nu-latn', {
    timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date(value)).map(({ type, value: part }) => [type, part]));
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}:${parts.second}` };
}

// Kept for callers using the old datetime-local helper.
export const localDeadline = (value) => {
  if (!value) return '';
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

export function assignmentForm(task = null, group = '', timezone = 'Asia/Tehran') {
  const legacy = task?.ends_at && !task.due_date ? legacyDeadlineParts(task.ends_at, timezone) : null;
  return {
    group: task?.group ?? group, title: task?.title || '', description: task?.description || '',
    kind: task?.kind || 'homework', subject: task?.subject ?? '',
    due_date: toPersianInput(task?.due_date || legacy?.date || ''), due_time: task?.due_time || legacy?.time || '',
  };
}

export function assignmentPayload(form, task = null, timezone = 'Asia/Tehran') {
  const fields = {};
  const title = form.title.trim();
  if (!title || title.length > 200) fields.title = 'عنوان را با حداکثر ۲۰۰ نویسه وارد کنید.';
  if (!task && (!/^\d+$/.test(String(form.group)) || Number(form.group) < 1)) fields.group = 'کلاس را انتخاب کنید.';
  if (!Object.hasOwn(assignmentKinds, form.kind)) fields.kind = 'نوع کار را انتخاب کنید.';
  if (form.subject !== '' && form.subject != null && (!/^\d+$/.test(String(form.subject)) || Number(form.subject) < 1)) fields.subject = 'درس معتبر را انتخاب کنید.';
  let dueDate = null;
  try { dueDate = persianInputToISO(form.due_date); } catch (error) { fields.due_date = error.message; }
  const dueTime = latinDigits(form.due_time).trim() || null;
  if (dueTime && !/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,6})?)?$/.test(dueTime)) fields.due_time = 'ساعت را بین ۰۰:۰۰ و ۲۳:۵۹ وارد کنید.';
  if (dueTime && !dueDate && !fields.due_date) fields.due_time = 'برای ثبت ساعت، ابتدا تاریخ را وارد کنید.';
  if (Object.keys(fields).length) {
    const error = new Error('فیلدهای مشخص‌شده را اصلاح کنید.');
    error.fields = fields;
    throw error;
  }
  const payload = {
    title, description: form.description || '', kind: form.kind, subject: form.subject === '' || form.subject == null ? null : Number(form.subject),
  };
  if (!task) payload.group = Number(form.group);
  if (task?.ends_at && !task.due_date) {
    const original = assignmentForm(task, '', timezone);
    if (dueDate === persianInputToISO(original.due_date) && dueTime === (original.due_time || null)) return payload;
    // Explicitly clear the legacy timestamp in the same PATCH that sets the new fields.
    payload.ends_at = null;
  }
  payload.due_date = dueDate;
  payload.due_time = dueTime;
  return payload;
}

export function assignmentDeadline(task, timezone = 'Asia/Tehran') {
  if (task.due_date) {
    const time = task.due_time ? `، ساعت ${String(task.due_time).slice(0, 5).replace(/\d/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[digit])}` : '';
    return `${persianDate(task.due_date)}${time}`;
  }
  if (!task.ends_at) return 'بدون موعد';
  const time = new Intl.DateTimeFormat('fa-IR', { timeZone: timezone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(task.ends_at));
  return `${persianDate(task.ends_at, timezone)}، ساعت ${time}`;
}

export function assignmentErrors(error) {
  if (error.fields) return error.fields;
  const fields = {};
  for (const name of ['group', 'title', 'description', 'kind', 'subject', 'due_date', 'due_time']) {
    const value = error.details?.[name];
    if (value) fields[name] = Array.isArray(value) ? value.join('، ') : String(value);
  }
  const rawCode = error.code || error.details?.code;
  const code = Array.isArray(rawCode) ? rawCode[0] : rawCode;
  if (code === 'invalid_subject') fields.subject = 'این درس متعلق به کلاس انتخاب‌شده نیست یا بایگانی شده است.';
  return fields;
}
