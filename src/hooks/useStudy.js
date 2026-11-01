import { useState, useCallback, useRef } from 'react';
import { backendApi } from '../services/backendApi';
import { useToast } from './useToast';
import { recordStudyAnswer } from '../utils/studySession';
import { getDashboardCache, setDashboardCache } from '../state/dashboardCache';

export const useStudy = (initialCards = [], mode = 'due') => {
    const [cards, setCards] = useState(initialCards);
    const [currentIndex, setCurrentIndex] = useState(0);
    const [flipped, setFlipped] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const pending = useRef(false);
    const { showToast } = useToast();
    const card = cards[currentIndex];
    const currentCard = card ? { ...card, index: currentIndex, total: cards.length } : null;
    const progress = cards.length ? Math.round((currentIndex / cards.length) * 100) : 0;

    const toggleFlip = useCallback(() => {
        if (!pending.current) setFlipped((value) => !value);
    }, []);

    const submitReview = useCallback(async (success) => {
        if (!card || !flipped || pending.current) return;
        pending.current = true;
        setSubmitting(true);
        try {
            await recordStudyAnswer(backendApi, mode, card.id, success);
            if (mode !== 'practice') {
                const cached = getDashboardCache();
                if (cached) setDashboardCache({ ...cached, dueCount: null });
            }
            setCurrentIndex((prev) => prev + 1);
            setFlipped(false);
        } catch (error) {
            showToast(error.message, 'error');
        } finally {
            pending.current = false;
            setSubmitting(false);
        }
    }, [card, flipped, mode, showToast]);

    const reset = useCallback((newCards) => {
        setCards(newCards);
        setCurrentIndex(0);
        setFlipped(false);
    }, []);

    return {
        cards, currentCard, currentIndex, flipped, progress, submitting,
        isFinished: currentIndex >= cards.length,
        toggleFlip, submitReview, reset,
    };
};
