import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { backendApi } from '../../src/services/backendApi';
import SchedulePanel from '../../src/components/Classroom/SchedulePanel';
import SubjectsPanel from '../../src/components/Classroom/SubjectsPanel';
import ClassPage from '../../src/pages/ClassPage/ClassPage';
vi.mock('../../src/services/backendApi', () => ({ backendApi: {
  groups: { retrieve: vi.fn(), schedule: vi.fn(), saveSchedule: vi.fn(), day: vi.fn() },
  subjects: { list: vi.fn(), create: vi.fn(), partialUpdate: vi.fn() },
} }));
const slots = () => Array.from({ length: 28 }, (_, i) => ({ weekday: Math.floor(i / 4), period: i % 4 + 1, subject: null, subject_name: null }));
const week = (version = 0) => ({ version, timezone: 'Asia/Tehran', slots: slots() });
const group = { id: 1, name: 'کلاس آزمایشی', is_member: true, current_role: 'admin' };
const subjects = [{ id: 11, group: 1, name: 'ریاضی با نام بلند برای بررسی خوانایی', is_archived: false }, { id: 12, group: 1, name: 'علوم', is_archived: false }, { id: 13, group: 1, name: 'درس بایگانی', is_archived: true }];
const page = (results, extra = {}) => ({ results, count: results.length, next: null, previous: null, ...extra });
const lost = vi.fn();
function mount(element, path = '/groups/1?section=schedule') {
  return render(<MemoryRouter initialEntries={[path]}>{element}</MemoryRouter>);
}
async function editor() {
  mount(<SchedulePanel group={group} onAccessLost={lost} />);
  await screen.findByRole('heading', { name: 'سه‌شنبه' });
  await userEvent.click(screen.getByRole('button', { name: 'ویرایش برنامه' }));
  await screen.findByRole('heading', { name: 'ویرایش برنامهٔ هفته' });
}
beforeEach(() => {
  vi.resetAllMocks();
  backendApi.groups.retrieve.mockResolvedValue(group);
  backendApi.groups.schedule.mockResolvedValue(week());
  backendApi.subjects.list.mockResolvedValue(page(subjects));
  backendApi.groups.day.mockResolvedValue({ ...week(), slots: slots().filter((slot) => slot.weekday === 3), weekday: 3, date: '2026-03-21' });
  backendApi.groups.saveSchedule.mockResolvedValue(week(1));
});
describe('day and week schedule', () => {
  it('uses the server day and Persian date, requests weekday zero explicitly and never invents selected-day dates', async () => {
    mount(<SchedulePanel group={{ ...group, current_role: 'member' }} onAccessLost={lost} />);
    await screen.findByRole('heading', { name: 'سه‌شنبه' });
    expect(screen.getByText(/۱۴۰۵/).getAttribute('datetime')).toBe('2026-03-21');
    expect(screen.getAllByRole('listitem')).toHaveLength(4);
    expect(screen.getByText('برای این روز درسی ثبت نشده')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'ویرایش برنامه' })).toBe(null);
    await userEvent.selectOptions(screen.getByLabelText('روز برنامه'), '0');
    await screen.findByText('برنامهٔ تکرارشوندهٔ سه‌شنبه');
    expect(backendApi.groups.day).toHaveBeenLastCalledWith(1, { weekday: 0 });
    expect(document.querySelector('time')).toBe(null);
    await userEvent.click(screen.getByRole('button', { name: 'امروز', exact: true }));
    await screen.findByText(/۱۴۰۵/);
    expect(backendApi.groups.day).toHaveBeenLastCalledWith(1, {});
  });
  it('shows all 28 positions, starting Saturday, with no manager controls for members', async () => {
    mount(<SchedulePanel group={{ ...group, current_role: 'member' }} onAccessLost={lost} />);
    await userEvent.click(screen.getByRole('button', { name: 'کل هفته' }));
    await screen.findByRole('region', { name: 'شنبه' });
    expect(screen.getAllByRole('listitem')).toHaveLength(28);
    expect(screen.getAllByRole('region').map((region) => region.getAttribute('aria-label')).slice(-7)).toEqual(['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه']);
  });
  it('offers retry after a failed read and hides content when membership is lost', async () => {
    backendApi.groups.day.mockRejectedValueOnce({ status: 500 });
    mount(<SchedulePanel group={group} onAccessLost={lost} />);
    await screen.findByRole('alert');
    expect(screen.queryByRole('list')).toBe(null);
    await userEvent.click(screen.getByRole('button', { name: 'تلاش دوباره' }));
    await screen.findByRole('list');
    backendApi.groups.day.mockRejectedValue({ status: 403 });
    await userEvent.click(screen.getByRole('button', { name: 'امروز', exact: true }));
    await waitFor(() => expect(lost).toHaveBeenCalled());
    expect(screen.queryByRole('list')).toBe(null);
  });
  it('does not request private subjects or schedules for nonmembers', async () => {
    backendApi.groups.retrieve.mockResolvedValue({ ...group, is_member: false, current_role: null, is_public: true });
    mount(<Routes><Route path="/groups/:id" element={<ClassPage />} /></Routes>);
    await screen.findByText(/ابتدا عضو شوید/);
    expect(backendApi.groups.day).not.toHaveBeenCalled();
    expect(backendApi.subjects.list).not.toHaveBeenCalled();
  });
});
describe('schedule writes and conflicts', () => {
  it('loads all subject pages, filters foreign and archived options, and saves all 28 positions once', async () => {
    backendApi.subjects.list.mockImplementation(({ page: number }) => Promise.resolve(number === '2'
      ? page([subjects[1], { id: 99, group: 2, name: 'کلاس دیگر' }])
      : page([subjects[0], subjects[2]], { next: '/api/subjects/?page=2' })));
    await editor();
    const selects = screen.getAllByRole('combobox');
    expect(selects).toHaveLength(28);
    expect(within(selects[0]).queryByRole('option', { name: 'درس بایگانی' })).toBe(null);
    expect(within(selects[0]).queryByRole('option', { name: 'کلاس دیگر' })).toBe(null);
    await userEvent.selectOptions(selects[0], '12');
    let finish;
    backendApi.groups.saveSchedule.mockImplementation(() => new Promise((resolve) => { finish = resolve; }));
    const save = screen.getByRole('button', { name: 'ذخیرهٔ برنامه' });
    fireEvent.click(save); fireEvent.click(save);
    expect(backendApi.groups.saveSchedule).toHaveBeenCalledTimes(1);
    const payload = backendApi.groups.saveSchedule.mock.calls[0][1];
    expect(payload.version).toBe(0);
    expect(payload.slots).toHaveLength(28);
    expect(payload.slots[0]).toEqual({ weekday: 0, period: 1, subject: 12 });
    expect(payload.slots[27]).toEqual({ weekday: 6, period: 4, subject: null });
    finish(week(1));
    await screen.findByText('برنامهٔ هفته ذخیره شد.');
  });
  it('merges independent edits, requires explicit conflict decisions, and saves with the fresh version', async () => {
    await editor();
    await userEvent.selectOptions(screen.getAllByRole('combobox')[0], '11');
    await userEvent.selectOptions(screen.getAllByRole('combobox')[1], '11');
    const remote = week(5); remote.slots[0] = { ...remote.slots[0], subject: 12, subject_name: 'علوم' }; remote.slots[2] = { ...remote.slots[2], subject: 12, subject_name: 'علوم' };
    backendApi.groups.schedule.mockResolvedValue(remote);
    backendApi.groups.saveSchedule.mockRejectedValueOnce({ status: 409, code: 'version_conflict' }).mockResolvedValueOnce(week(6));
    await userEvent.click(screen.getByRole('button', { name: 'ذخیرهٔ برنامه' }));
    await screen.findByRole('region', { name: 'اختلاف‌های برنامه' });
    expect(screen.getByRole('button', { name: 'ذخیرهٔ برنامه' }).disabled).toBe(true);
    expect(screen.getAllByRole('combobox')[1].value).toBe('11');
    expect(screen.getAllByRole('combobox')[2].value).toBe('12');
    await userEvent.click(screen.getByRole('radio', { name: /نسخهٔ تازه: علوم/ }));
    await userEvent.click(screen.getByRole('button', { name: 'ذخیرهٔ برنامه' }));
    await screen.findByText('برنامهٔ هفته ذخیره شد.');
    expect(backendApi.groups.saveSchedule.mock.calls[1][1]).toMatchObject({ version: 5, slots: expect.arrayContaining([{ weekday: 0, period: 1, subject: 12 }, { weekday: 0, period: 2, subject: 11 }, { weekday: 0, period: 3, subject: 12 }]) });
  });
  it('retains edits when conflict reload fails, and retries without submitting a stale version', async () => {
    await editor();
    await userEvent.selectOptions(screen.getAllByRole('combobox')[0], '11');
    backendApi.groups.saveSchedule.mockRejectedValueOnce({ status: 409, code: 'version_conflict' });
    backendApi.groups.schedule.mockRejectedValueOnce({ status: 500 });
    await userEvent.click(screen.getByRole('button', { name: 'ذخیرهٔ برنامه' }));
    await screen.findByRole('alert');
    expect(screen.getAllByRole('combobox')[0].value).toBe('11');
    expect(screen.getByRole('button', { name: 'ذخیرهٔ برنامه' }).disabled).toBe(true);
    backendApi.groups.schedule.mockResolvedValue(week(2));
    await userEvent.click(screen.getByRole('button', { name: 'دریافت نسخهٔ تازه با حفظ تغییرها' }));
    await screen.findByText(/نسخهٔ تازه دریافت شد/);
    expect(screen.getAllByRole('combobox')[0].value).toBe('11');
    expect(backendApi.groups.saveSchedule).toHaveBeenCalledTimes(1);
  });
  it('blocks archived slots until replaced and preserves edits on validation/network errors', async () => {
    const initial = week(); initial.slots[0] = { ...initial.slots[0], subject: 13, subject_name: 'درس بایگانی' };
    backendApi.groups.schedule.mockResolvedValue(initial);
    await editor();
    expect(screen.getByRole('button', { name: 'ذخیرهٔ برنامه' }).disabled).toBe(true);
    await userEvent.selectOptions(screen.getAllByRole('combobox')[0], '11');
    backendApi.groups.saveSchedule.mockRejectedValueOnce({ status: 400, message: 'خطای اعتبارسنجی' });
    await userEvent.click(screen.getByRole('button', { name: 'ذخیرهٔ برنامه' }));
    await screen.findByText('خطای اعتبارسنجی');
    expect(screen.getAllByRole('combobox')[0].value).toBe('11');
    await userEvent.click(screen.getByRole('button', { name: 'انصراف از ویرایش' }));
    expect(backendApi.groups.saveSchedule).toHaveBeenCalledTimes(1);
  });
});
describe('subjects', () => {
  it('shows archived and active subjects with pagination, but no writes for members', async () => {
    backendApi.subjects.list.mockResolvedValueOnce(page(subjects, { count: 21, next: '?page=2' })).mockResolvedValueOnce(page([{ ...subjects[0], id: 21, name: 'درس صفحهٔ دوم' }], { count: 21, previous: '?page=1' }));
    mount(<SubjectsPanel group={{ ...group, current_role: 'member' }} onAccessLost={lost} />);
    await screen.findByText('بایگانی‌شده');
    expect(screen.queryByRole('button', { name: 'افزودن درس' })).toBe(null);
    await userEvent.click(screen.getByRole('button', { name: 'بعدی' }));
    await screen.findByText('درس صفحهٔ دوم');
    expect(backendApi.subjects.list).toHaveBeenLastCalledWith({ group: 1, page: 2 });
  });
  it('creates, edits, archives and restores through the documented payloads', async () => {
    backendApi.subjects.create.mockResolvedValue({ id: 20, group: 1, name: 'ادبیات' });
    backendApi.subjects.partialUpdate.mockResolvedValue({ ...subjects[0], name: 'نام تازه' });
    mount(<SubjectsPanel group={group} onAccessLost={lost} />, '/groups/1?section=subjects');
    await screen.findByText(subjects[0].name);
    await userEvent.click(screen.getByRole('button', { name: 'افزودن درس' }));
    await userEvent.type(screen.getByLabelText('نام درس'), ' ادبیات ');
    await userEvent.click(screen.getByRole('button', { name: 'ذخیرهٔ درس' }));
    await waitFor(() => expect(backendApi.subjects.create).toHaveBeenCalledWith({ group: 1, name: 'ادبیات' }));
    await screen.findByRole('button', { name: 'افزودن درس' });
    await userEvent.click(screen.getByRole('button', { name: `ویرایش ${subjects[0].name}` }));
    await userEvent.clear(screen.getByLabelText('نام درس'));
    await userEvent.type(screen.getByLabelText('نام درس'), 'نام تازه');
    await userEvent.click(screen.getByRole('button', { name: 'ذخیرهٔ درس' }));
    await waitFor(() => expect(backendApi.subjects.partialUpdate).toHaveBeenCalledWith(11, { name: 'نام تازه' }));
    await screen.findByRole('button', { name: 'افزودن درس' });
    await userEvent.click(screen.getByRole('button', { name: `بایگانی ${subjects[0].name}` }));
    await waitFor(() => expect(backendApi.subjects.partialUpdate).toHaveBeenCalledWith(11, { is_archived: true }));
    await screen.findByRole('button', { name: 'افزودن درس' });
    await userEvent.click(screen.getByRole('button', { name: 'بازگرداندن درس بایگانی' }));
    await waitFor(() => expect(backendApi.subjects.partialUpdate).toHaveBeenCalledWith(13, { is_archived: false }));
  });
  it('retains invalid form input and exposes field errors for correction', async () => {
    backendApi.subjects.create.mockRejectedValue({ status: 400, message: 'نام درس نامعتبر است' });
    mount(<SubjectsPanel group={group} onAccessLost={lost} />);
    await userEvent.click(screen.getByRole('button', { name: 'افزودن درس' }));
    await userEvent.type(screen.getByLabelText('نام درس'), 'متن من');
    await userEvent.click(screen.getByRole('button', { name: 'ذخیرهٔ درس' }));
    await screen.findByText('نام درس نامعتبر است');
    expect(screen.getByLabelText('نام درس').value).toBe('متن من');
  });
});
