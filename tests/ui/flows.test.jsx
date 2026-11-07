import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import { AuthContext } from '../../src/contexts/auth-context';
import { backendApi } from '../../src/services/backendApi';
import { AuthProvider } from '../../src/contexts/AuthContext';
import { pendingInvite, rememberInvite } from '../../src/utils/destination';
import Account from '../../src/pages/Account/Account';
import Invite from '../../src/pages/Invite/Invite';
import Login from '../../src/pages/Login/Login';
import DecksPage from '../../src/pages/DecksPage/DecksPage';
import DeckEdit from '../../src/pages/DeckEdit/DeckEdit';
import DashboardHome from '../../src/pages/DashboardHome/DashboardHome';
import PublicationActions from '../../src/components/PublicationActions/PublicationActions';
import InviteLinks from '../../src/components/InviteLinks/InviteLinks';
import GroupMembersModal from '../../src/components/GroupMembersModal/GroupMembersModal';
import ClassPage from '../../src/pages/ClassPage/ClassPage';
import { ToastProvider } from '../../src/contexts/ToastContext';

vi.mock('../../src/services/backendApi', () => ({ backendApi: {
  auth: { register: vi.fn(), verifyEmail: vi.fn(), resendEmail: vi.fn(), token: vi.fn(), google: vi.fn() },
  profile: { me: vi.fn() }, home: vi.fn(),
  inviteLinks: { preview: vi.fn(), accept: vi.fn() },
  groups: { list: vi.fn(), retrieve: vi.fn(), day: vi.fn(), inviteLinks: vi.fn(), createInviteLink: vi.fn(), revokeInviteLink: vi.fn() },
  categories: { list: vi.fn(), decks: vi.fn() }, subjects: { list: vi.fn() },
  flashcards: { list: vi.fn(), create: vi.fn(), bulkAdd: vi.fn(), partialUpdate: vi.fn() },
  decks: { list: vi.fn(), retrieve: vi.fn(), create: vi.fn(), partialUpdate: vi.fn(), submit: vi.fn(), publish: vi.fn(), reject: vi.fn(), toggleFollow: vi.fn() },
  study: { enrollment: vi.fn() },
} }));
const token = 'a'.repeat(43);
const member = { id: 1, name: 'کلاس اول', current_role: 'member', is_member: true };
const manager = { ...member, current_role: 'admin' };
const deck = { code: 'ABC', title: 'دستهٔ آزمایشی', creator: 'student', visibility: 'class', group: 1, publication_status: 'draft', card_count: 0, categories: [] };
function Location() { const location = useLocation(); return <output data-testid="location">{location.pathname}{location.search}</output>; }
function mount(element, { path = '/', route = '*', auth = { token: 'access', user: { username: 'student' } } } = {}) {
  return render(<MemoryRouter initialEntries={[path]}><AuthContext.Provider value={auth}><ToastProvider><Routes><Route path={route} element={element} /><Route path="*" element={<Location />} /></Routes><Location /></ToastProvider></AuthContext.Provider></MemoryRouter>);
}
beforeEach(() => {
  vi.resetAllMocks();
  backendApi.profile.me.mockResolvedValue({ username: 'student', name: 'دانش‌آموز' });
  backendApi.groups.list.mockResolvedValue([member]);
  backendApi.groups.retrieve.mockResolvedValue(member);
  backendApi.subjects.list.mockResolvedValue({ count: 0, results: [], next: null });
  backendApi.categories.list.mockResolvedValue({ count: 0, results: [], next: null });
  backendApi.flashcards.list.mockResolvedValue({ count: 0, results: [], next: null });
});
describe('invitation and account flows', () => {
  it('preserves destination through registration and email verification without joining or signing in', async () => {
    rememberInvite(`/invite/${token}`);
    const user = userEvent.setup();
    const view = mount(<Account />, { path: '/register', route: '/register', auth: {} });
    await user.type(screen.getByLabelText('ایمیل'), 'student@example.test');
    await user.type(screen.getByLabelText('رمز عبور'), 'test-password');
    await user.click(screen.getByRole('button', { name: 'ثبت‌نام' }));
    await screen.findByText(/لینک تأیید برای ایمیل شما/);
    expect(backendApi.auth.register).toHaveBeenCalledWith({ email: 'student@example.test', password: 'test-password' });
    expect(localStorage.getItem('access_token')).toBe(null);
    expect(pendingInvite()).toBe(`/invite/${token}`);
    view.unmount();
    mount(<Account mode="verify" />, { path: '/verify-email/email-key', route: '/verify-email/:key', auth: {} });
    await user.click(screen.getByRole('button', { name: 'تأیید ایمیل' }));
    await screen.findByText(/ایمیل تأیید شد/);
    expect(backendApi.auth.verifyEmail).toHaveBeenCalledWith('email-key');
    expect(backendApi.inviteLinks.accept).not.toHaveBeenCalled();
    expect(pendingInvite()).toBe(`/invite/${token}`);
  });
  it('previews only; accepts once after an explicit click and clears return destination', async () => {
    backendApi.inviteLinks.preview.mockResolvedValue({ group_name: 'کلاس اول', group_description: '<b>متن ساده</b>', invite_destination: `/invite/${token}` });
    let resolveAccept;
    backendApi.inviteLinks.accept.mockImplementation(() => new Promise((resolve) => { resolveAccept = resolve; }));
    mount(<Invite />, { path: `/invite/${token}`, route: '/invite/:token' });
    await screen.findByText('کلاس اول');
    expect(screen.getByText('<b>متن ساده</b>').querySelector('b')).toBe(null);
    expect(backendApi.inviteLinks.accept).not.toHaveBeenCalled();
    const accept = screen.getByRole('button', { name: /پذیرش دعوت/ });
    fireEvent.click(accept); fireEvent.click(accept);
    expect(backendApi.inviteLinks.accept).toHaveBeenCalledTimes(1);
    resolveAccept({ group: 1, role: 'member' });
    await waitFor(() => expect(pendingInvite()).toBe(null));
    expect(screen.getAllByTestId('location').some((node) => node.textContent === '/groups/1')).toBe(true);
  });
  it('presents terminal invitation errors and never allows acceptance', async () => {
    backendApi.inviteLinks.preview.mockRejectedValue({ code: 'exhausted_invitation' });
    mount(<Invite />, { path: `/invite/${token}`, route: '/invite/:token' });
    expect((await screen.findByRole('alert')).textContent).toContain('ظرفیت');
    expect(screen.queryByRole('button', { name: /پذیرش/ })).toBe(null);
  });
  it('logs in with email and returns to invitation; renders no private destination externally', async () => {
    rememberInvite(`/invite/${token}`);
    backendApi.auth.token.mockResolvedValue({ access: 'access', refresh: 'refresh', user: { username: 'student' } });
    render(<MemoryRouter initialEntries={['/login']}><AuthProvider><ToastProvider><Routes><Route path="/login" element={<Login />} /><Route path="/invite/:token" element={<Location />} /></Routes></ToastProvider></AuthProvider></MemoryRouter>);
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('نام کاربری یا ایمیل'), 'student@example.test');
    await user.type(screen.getByLabelText('رمز عبور'), 'existing-password');
    await user.click(screen.getByRole('button', { name: 'ورود', exact: true }));
    await waitFor(() => expect(screen.getByTestId('location').textContent).toBe(`/invite/${token}`));
    expect(backendApi.auth.token).toHaveBeenCalledWith({ email: 'student@example.test', password: 'existing-password' });
  });
});
describe('publication and lists', () => {
  it('allows authors to submit a draft but hides manager actions', async () => {
    backendApi.decks.submit.mockResolvedValue({ ...deck, publication_status: 'pending' });
    const onChange = vi.fn();
    mount(<PublicationActions content={deck} group={member} onChange={onChange} />);
    expect(screen.queryByRole('button', { name: 'انتشار', exact: true })).toBe(null);
    await userEvent.click(screen.getByRole('button', { name: 'ارسال برای تأیید' }));
    await waitFor(() => expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ publication_status: 'pending' })));
  });
  it('requires rejection reason and exposes publish/reject only to managers', async () => {
    backendApi.decks.reject.mockResolvedValue({ ...deck, publication_status: 'rejected' });
    mount(<PublicationActions content={{ ...deck, publication_status: 'pending' }} group={manager} />);
    await userEvent.click(screen.getByRole('button', { name: 'رد پیشنهاد', exact: true }));
    await userEvent.type(screen.getByLabelText('دلیل رد'), 'سؤال را روشن‌تر بنویسید');
    await userEvent.click(screen.getByRole('button', { name: 'ثبت رد پیشنهاد' }));
    await waitFor(() => expect(backendApi.decks.reject).toHaveBeenCalledWith('ABC', 'سؤال را روشن‌تر بنویسید'));
  });
  it('retains filters across pages and resets page when filter changes', async () => {
    backendApi.decks.list.mockResolvedValue({ count: 42, results: [], previous: 'page=1', next: 'page=3' });
    mount(<DecksPage />, { path: '/decks?page=2&group=1&search=math' });
    await screen.findByRole('button', { name: 'بعدی' });
    await userEvent.click(screen.getByRole('button', { name: 'بعدی' }));
    await waitFor(() => expect(backendApi.decks.list).toHaveBeenLastCalledWith(expect.objectContaining({ group: '1', search: 'math', page: 3 })));
    await userEvent.selectOptions(screen.getByLabelText('انتشار'), 'pending');
    await waitFor(() => expect(backendApi.decks.list).toHaveBeenLastCalledWith(expect.objectContaining({ publication_status: 'pending', page: 1 })));
  });
  it('loads all card pages from flashcards and renders card text without HTML', async () => {
    backendApi.decks.retrieve.mockResolvedValue(deck);
    backendApi.flashcards.list.mockImplementation(async ({ page }) => page === '2' ? { results: [{ id: 2, position: 1, front: 'پرسش دوم', back: 'پاسخ دوم' }], next: null } : { results: [{ id: 1, position: 0, front: '<img src=x onerror=alert(1)>', back: '<b>پاسخ</b>' }], next: '?page=2' });
    mount(<DeckEdit />, { path: '/deck/ABC', route: '/deck/:code' });
    await screen.findByText('پرسش دوم');
    expect(screen.getByText('<img src=x onerror=alert(1)>').querySelector('img')).toBe(null);
    await userEvent.click(screen.getAllByRole('button', { name: 'نمایش پاسخ' })[0]);
    expect(screen.getByText('<b>پاسخ</b>').querySelector('b')).toBe(null);
    expect(backendApi.flashcards.list).toHaveBeenCalledTimes(2);
  });
  it('keeps home summary separate from full lists and uses full count, not queue length', async () => {
    backendApi.home.mockResolvedValue({ due_count: 42, review_count: 3, recall_count: 2, new_remaining: 7, decks: [], assignments: [], today: [], links: {} });
    backendApi.groups.list.mockResolvedValue([]);
    mount(<DashboardHome />);
    await screen.findByText('۴۲');
    expect(screen.getByRole('link', { name: 'همهٔ دسته‌ها' }).getAttribute('href')).toBe('/decks');
    expect(backendApi.decks.list).not.toHaveBeenCalled();
  });
  it('separates follow and study enrollment', async () => {
    backendApi.decks.list.mockResolvedValue({ count: 1, results: [{ ...deck, publication_status: 'published' }], next: null });
    backendApi.study.enrollment.mockResolvedValue({ is_active: true });
    mount(<DecksPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'فعال‌کردن مطالعه' }));
    await waitFor(() => expect(backendApi.study.enrollment).toHaveBeenCalledWith('ABC', true));
    expect(backendApi.decks.toggleFollow).not.toHaveBeenCalled();
  });
  it('never fetches invitation administration for ordinary members', () => {
    mount(<InviteLinks group={member} />);
    expect(backendApi.groups.inviteLinks).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'ساخت لینک دعوت' })).toBe(null);
  });
});

describe('creation and privacy boundaries', () => {
  it('creates a class deck with numeric destination IDs and excludes archived subjects', async () => {
    backendApi.subjects.list.mockResolvedValue({ results: [{ id: 2, group: 1, name: 'علوم', is_archived: false }, { id: 3, group: 1, name: 'قدیمی', is_archived: true }], next: null });
    backendApi.decks.create.mockResolvedValue({ ...deck, code: 'NEW' });
    mount(<DeckEdit />, { path: '/deck/new', route: '/deck/new' });
    await screen.findByLabelText('عنوان');
    await userEvent.type(screen.getByLabelText('عنوان'), 'دسته جدید');
    await userEvent.selectOptions(screen.getByLabelText('مقصد دسته'), 'class');
    await userEvent.selectOptions(screen.getByLabelText('کلاس'), '1');
    await screen.findByRole('option', { name: 'علوم' });
    expect(screen.queryByRole('option', { name: 'قدیمی' })).toBe(null);
    await userEvent.selectOptions(screen.getByLabelText('درس'), '2');
    await userEvent.click(screen.getByRole('button', { name: 'ذخیره و ادامه' }));
    await waitFor(() => expect(backendApi.decks.create).toHaveBeenCalledWith({ title: 'دسته جدید', description: '', category_ids: [], visibility: 'class', group: 1, subject: 2 }));
  });
  it('does not fetch internal content for a nonmember, even for a public class', async () => {
    backendApi.groups.retrieve.mockResolvedValue({ ...member, is_member: false, current_role: null, is_public: true });
    mount(<ClassPage />, { path: '/groups/1', route: '/groups/:id' });
    await screen.findByText(/ابتدا عضو شوید/);
    expect(backendApi.decks.list).not.toHaveBeenCalled();
    expect(backendApi.subjects.list).not.toHaveBeenCalled();
    expect(backendApi.groups.inviteLinks).not.toHaveBeenCalled();
  });
  it('shows issued raw invite only once, then lists only metadata', async () => {
    backendApi.groups.inviteLinks.mockResolvedValue([{ id: 7, uses: 0, max_uses: null, expires_at: '2026-11-14T00:00:00Z', revoked_at: null }]);
    backendApi.groups.createInviteLink.mockResolvedValue({ id: 7, token });
    const view = mount(<InviteLinks group={manager} />);
    await userEvent.click(screen.getByRole('button', { name: 'ساخت لینک دعوت' }));
    await screen.findByLabelText('لینک تازه');
    expect(backendApi.groups.createInviteLink).toHaveBeenCalledWith(1, { expires_in_days: 7, max_uses: null });
    view.unmount();
    mount(<InviteLinks group={manager} />);
    await screen.findByRole('button', { name: 'ابطال لینک' });
    expect(screen.queryByLabelText('لینک تازه')).toBe(null);
  });
  it('keeps keyboard focus in the member dialog and restores the trigger on dismissal', async () => {
    const trigger = document.createElement('button'); document.body.appendChild(trigger); trigger.focus();
    const onClose = vi.fn();
    const view = mount(<GroupMembersModal group={{ ...member, isMember: true, members: [] }} onClose={onClose} />);
    const dialog = screen.getByRole('dialog');
    expect(document.activeElement).toBe(dialog);
    await userEvent.tab({ shift: true });
    expect(dialog.contains(document.activeElement)).toBe(true);
    await userEvent.keyboard('{Escape}'); expect(onClose).toHaveBeenCalledTimes(1);
    view.unmount(); expect(document.activeElement).toBe(trigger); trigger.remove();
  });
});
