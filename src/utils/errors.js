const messages = {
  expired_invitation: 'اعتبار این دعوت تمام شده است. از مدیر کلاس لینک تازه بگیرید.',
  revoked_invitation: 'این دعوت لغو شده است. از مدیر کلاس لینک تازه بگیرید.',
  exhausted_invitation: 'ظرفیت این دعوت تکمیل شده است. از مدیر کلاس لینک تازه بگیرید.',
  inviter_not_manager: 'صادرکنندهٔ این دعوت دیگر مدیر کلاس نیست. لینک تازه بگیرید.',
  email_not_verified: 'ابتدا ایمیل خود را تأیید کنید و سپس دوباره وارد شوید.',
  content_changed: 'محتوا تغییر کرده است. اطلاعات تازه را دریافت کنید.',
  version_conflict: 'اطلاعات در دستگاه دیگری تغییر کرده است. صفحه را به‌روز کنید.',
  event_id_conflict: 'شناسهٔ ارزیابی تکراری است. جلسه را دوباره باز کنید.',
  answer_not_revealed: 'ابتدا پاسخ را آشکار کنید.',
  daily_new_limit: 'سقف کارت‌های جدید امروز تکمیل شده است.',
  study_access_lost: 'دسترسی شما به این دسته قطع شده است.',
  turn_expired: 'اعتبار نوبت تمرین تمام شده است. صف تازه بگیرید.',
  card_not_due: 'موعد مرور این کارت نرسیده است. صف تازه بگیرید.',
};
export function errorMessage(error) {
  if (/unable to log in|no active account|invalid credentials/i.test(error?.message || '')) return 'ایمیل، نام کاربری یا رمز عبور اشتباه است.';
  if (/e-?mail is not verified/i.test(error?.message || '')) return messages.email_not_verified;
  if (messages[error?.code]) return messages[error.code];
  if (error?.status === 403) return 'اجازهٔ انجام این کار را ندارید.';
  if (error?.status === 404) return 'این مورد در دسترس نیست یا دسترسی شما تغییر کرده است.';
  if (error?.status === 429) return 'درخواست‌ها زیاد بوده‌اند. کمی بعد دوباره تلاش کنید.';
  if (error?.status >= 500) return 'ارتباط با سرور دچار مشکل شده است. دوباره تلاش کنید.';
  return error?.message || 'دریافت اطلاعات انجام نشد. دوباره تلاش کنید.';
}
export const publicationLabel = (status) => ({ draft: 'پیش‌نویس', pending: 'در انتظار تأیید', published: 'منتشرشده', rejected: 'ردشده' }[status] || '');
export const persianDate = (value, timezone = 'Asia/Tehran') => {
  if (!value) return 'بدون موعد';
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const date = new Date(dateOnly ? `${value}T12:00:00Z` : value);
  if (Number.isNaN(date.getTime())) return 'تاریخ نامعتبر';
  return new Intl.DateTimeFormat('fa-IR-u-ca-persian', { dateStyle: 'medium', timeZone: dateOnly ? 'UTC' : timezone }).format(date);
};
