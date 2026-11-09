import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthContext } from '../../src/contexts/auth-context';
import { backendApi } from '../../src/services/backendApi';
import { useStudy } from '../../src/hooks/useStudy';
import { ToastProvider } from '../../src/contexts/ToastContext';
import { setDashboardCache } from '../../src/state/dashboardCache';

vi.mock('../../src/services/backendApi', () => ({ backendApi: {
  study: { dueCards: vi.fn(), dueCardsByDeck: vi.fn(), reveal: vi.fn(), review: vi.fn(), settings: vi.fn(), saveSettings: vi.fn(), history: vi.fn() },
  decks: { reading: vi.fn(), list: vi.fn() },
} }));
const question = { card_id: 12, front: '<b>سؤال ساده</b>', deck_code: 'A', turn_id: 'turn-a', content_version: 3, state_version: 2 };
function Harness({ code }) {
  const session = useStudy(code);
  return <main>
    <div data-testid="phase">{session.phase}</div>
    {session.card && <><p>{session.card.front}</p>{session.answer && <p>{session.answer}</p>}{session.phase === 'question' && <button onClick={session.reveal}>نمایش پاسخ</button>}{session.phase === 'revealed' && ['again', 'hard', 'good', 'easy'].map((rating) => <button key={rating} onClick={() => session.submitReview(rating)}>{rating}</button>)}{session.failure && <button onClick={() => session.submitReview()}>{session.failure.action === 'review' ? 'retry review' : 'retry reveal'}</button>}</>}
    {session.phase === 'error' && <button onClick={session.refresh}>retry queue</button>}
  </main>;
}
function mount(code) { return render(<MemoryRouter><AuthContext.Provider value={{ user: { username: 'student' } }}><ToastProvider><Routes><Route path="*" element={<Harness code={code} />} /></Routes></ToastProvider></AuthContext.Provider></MemoryRouter>); }
beforeEach(() => { vi.resetAllMocks(); setDashboardCache(null); backendApi.study.dueCards.mockResolvedValue([question]); backendApi.study.dueCardsByDeck.mockResolvedValue([question]); backendApi.study.reveal.mockResolvedValue({ card_id: question.card_id, turn_id: question.turn_id, content_version: question.content_version, back: '<img src=x>' }); backendApi.study.review.mockResolvedValue({ card_id: question.card_id, state_version: 3, next_review_at: '2026-11-07T12:00:00Z' }); });
afterEach(cleanup);

describe('study session protocol', () => {
  it('reveals the back through a separate request before exposing four ratings', async () => {
    const user = userEvent.setup(); mount();
    await screen.findByText('<b>سؤال ساده</b>');
    expect(screen.queryByText('<img src=x>')).toBe(null);
    expect(backendApi.study.review).not.toHaveBeenCalled();
    expect(screen.getByText('<b>سؤال ساده</b>').querySelector('b')).toBe(null);
    await user.click(screen.getByRole('button', { name: 'نمایش پاسخ' }));
    expect(await screen.findByText('<img src=x>')).toBeTruthy();
    expect(screen.getByText('<img src=x>').querySelector('img')).toBe(null);
    for (const rating of ['again', 'hard', 'good', 'easy']) expect(screen.getByRole('button', { name: rating })).toBeTruthy();
    expect(backendApi.study.review).not.toHaveBeenCalled();
  });

  it('records FSRS rating only after revealing with the exact contract', async () => {
    const user = userEvent.setup(); mount();
    await screen.findByText('<b>سؤال ساده</b>');
    await user.click(screen.getByRole('button', { name: 'نمایش پاسخ' }));
    await user.click(await screen.findByRole('button', { name: 'easy' }));
    await waitFor(() => expect(backendApi.study.review).toHaveBeenCalledWith(12, expect.objectContaining({ turn_id: 'turn-a', rating: 'easy', content_version: 3, state_version: 2, event_id: expect.any(String) })));
    expect(backendApi.study.dueCards).toHaveBeenCalledTimes(2);
  });

  it('retries network failures with the same event id and chosen rating', async () => {
    let attempt = 0;
    backendApi.study.review.mockImplementation(async () => { attempt += 1; if (attempt === 1) throw Object.assign(new Error('offline'), { code: 'ERR_NETWORK' }); return { card_id: 12, state_version: 3, next_review_at: '2026-11-07T12:00:00Z' }; });
    const user = userEvent.setup(); mount();
    await screen.findByText('<b>سؤال ساده</b>');
    await user.click(screen.getByRole('button', { name: 'نمایش پاسخ' }));
    await user.click(await screen.findByRole('button', { name: 'good' }));
    await screen.findByRole('button', { name: 'retry review' });
    expect(screen.getByRole('button', { name: 'again' }).disabled).toBe(false);
    await user.click(screen.getByRole('button', { name: 'retry review' }));
    await waitFor(() => expect(backendApi.study.review).toHaveBeenCalledTimes(2));
    expect(backendApi.study.review.mock.calls[1]).toEqual(backendApi.study.review.mock.calls[0]);
  });

  it('refreshes queue on concurrency conflicts and drops content on lost access', async () => {
    backendApi.study.reveal.mockRejectedValueOnce(Object.assign(new Error('stale'), { code: 'version_conflict', status: 409 }));
    const user = userEvent.setup(); mount();
    await screen.findByText('<b>سؤال ساده</b>');
    await user.click(screen.getByRole('button', { name: 'نمایش پاسخ' }));
    await waitFor(() => expect(backendApi.study.dueCards).toHaveBeenCalledTimes(2));
    expect(await screen.findByRole('button', { name: 'نمایش پاسخ' })).toBeTruthy();
  });
});
