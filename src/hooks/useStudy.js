import { useState, useCallback, useRef, useEffect } from 'react';
import { backendApi } from '../services/backendApi';
import { dueCards, reviewPayload } from '../utils/studySession';
import { errorMessage } from '../utils/errors';
import { setDashboardCache } from '../state/dashboardCache';

const refreshCodes = new Set(['content_changed', 'version_conflict', 'turn_expired', 'card_not_due', 'event_id_conflict', 'daily_new_limit']);
const initialState = { cards: [], index: 0, phase: 'loading', answer: null, failure: null, notice: '', reviewed: 0 };

export function useStudy(code) {
  const [state, setState] = useState(initialState);
  const generation = useRef(0);
  const alive = useRef(false);
  const busy = useRef(false);
  const request = useRef(null);
  const current = useCallback((version) => alive.current && generation.current === version, []);

  const loadQueue = useCallback(async (version, notice = '') => {
    if (!current(version)) return;
    request.current = null;
    setState((previous) => ({ ...previous, cards: [], index: 0, answer: null, failure: null, phase: 'loading', notice }));
    try {
      const cards = dueCards(await (code ? backendApi.study.dueCardsByDeck(code) : backendApi.study.dueCards()));
      if (current(version)) setState((previous) => ({ ...previous, cards, phase: cards.length ? 'question' : 'empty' }));
    } catch (error) {
      if (current(version)) setState((previous) => ({ ...previous, phase: 'error', failure: { action: 'queue', message: errorMessage(error) } }));
    }
  }, [code, current]);

  useEffect(() => {
    alive.current = true;
    const version = ++generation.current;
    busy.current = true;
    Promise.resolve().then(() => {
      if (current(version)) return loadQueue(version);
    }).finally(() => { if (current(version)) busy.current = false; });
    return () => { alive.current = false; generation.current += 1; };
  }, [current, loadQueue]);

  const refresh = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    const version = generation.current;
    await loadQueue(version);
    if (current(version)) busy.current = false;
  }, [current, loadQueue]);

  const recover = async (error, action, version) => {
    if (!current(version)) return;
    const message = errorMessage(error);
    if (refreshCodes.has(error.code)) {
      await loadQueue(version, message);
    } else if (error.code === 'study_access_lost' || [403, 404].includes(error.status)) {
      request.current = null;
      const deck = state.cards[state.index]?.deck_code;
      const cards = state.cards.slice(state.index + 1).filter((card) => !deck || card.deck_code !== deck);
      setState((previous) => ({ ...previous, cards, index: 0, phase: cards.length ? 'question' : 'empty', answer: null, failure: null, notice: message }));
    } else if (error.code === 'answer_not_revealed') {
      request.current = null;
      setState((previous) => ({ ...previous, phase: 'question', answer: null, failure: null, notice: message }));
    } else if (action === 'review' && error.status >= 400 && error.status < 500) {
      request.current = null;
      await loadQueue(version, message);
    } else {
      setState((previous) => ({ ...previous, phase: action === 'review' ? 'revealed' : 'question', failure: { action, message } }));
    }
  };

  const reveal = async () => {
    if (busy.current || state.phase !== 'question') return;
    const card = state.cards[state.index];
    if (!card) return;
    busy.current = true;
    const version = generation.current;
    setState((previous) => ({ ...previous, phase: 'revealing', failure: null }));
    try {
      const result = await backendApi.study.reveal(card.turn_id);
      if (!current(version)) return;
      if (result.turn_id !== card.turn_id || result.card_id !== card.card_id || result.content_version !== card.content_version) {
        await recover({ code: 'content_changed' }, 'reveal', version);
      } else if (typeof result.back !== 'string') {
        throw new Error('پاسخ کارت دریافت نشد. دوباره تلاش کنید.');
      } else {
        setState((previous) => ({ ...previous, phase: 'revealed', answer: result.back, notice: '' }));
      }
    } catch (error) { await recover(error, 'reveal', version); }
    finally { if (current(version)) busy.current = false; }
  };

  const submitReview = async (rating) => {
    if (busy.current || state.phase !== 'revealed') return;
    const card = state.cards[state.index];
    if (!card || (request.current && rating && request.current.rating !== rating)) return;
    const selectedRating = request.current?.rating || rating;
    if (!request.current) request.current = reviewPayload(card, rating);
    busy.current = true;
    const version = generation.current;
    setState((previous) => ({ ...previous, phase: 'submitting', failure: null }));
    try {
      const result = await backendApi.study.review(card.card_id, request.current);
      if (!current(version)) return;
      if (result.card_id !== card.card_id || !Number.isInteger(result.state_version) || typeof result.next_review_at !== 'string') throw new Error('پاسخ ثبت مرور معتبر نیست؛ همان ارزیابی را دوباره بررسی کنید.');
      request.current = null;
      setDashboardCache(null);
      setState((previous) => ({ ...previous, reviewed: previous.reviewed + 1, index: previous.index + 1, answer: null, phase: 'question', notice: '' }));
      if (state.index + 1 >= state.cards.length) await loadQueue(version);
    } catch (error) {
      if (request.current) request.current.rating = selectedRating;
      await recover(error, 'review', version);
    }
    finally { if (current(version)) busy.current = false; }
  };

  return { ...state, card: state.cards[state.index], reveal, submitReview, refresh };
}
