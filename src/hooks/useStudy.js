import { useState } from "react";
import { useApi } from "./useApi";
import { useToast } from "./useToast";

export const useStudy = (initialCards = []) => {
    const [cards, setCards] = useState(initialCards);
    const [currentIndex, setCurrentIndex] = useState(0);
    const [flipped, setFlipped] = useState(false);
    const { backendApi } = useApi();
    const { showToast } = useToast();

    // Add index and total to currentCard for easier display
    const currentCard = cards[currentIndex]
        ? { ...cards[currentIndex], index: currentIndex, total: cards.length }
        : null;
    const progress = cards.length
        ? Math.round((currentIndex / cards.length) * 100)
        : 0;

    const toggleFlip = () => setFlipped(!flipped);

    const submitReview = async (success) => {
        if (!currentCard) return;

        try {
            await backendApi.study.review(currentCard.id, { success });
            setCurrentIndex((prev) => prev + 1);
            setFlipped(false);
        } catch (error) {
            showToast(error.message, "error");
        }
    };

    const reset = (newCards) => {
        setCards(newCards);
        setCurrentIndex(0);
        setFlipped(false);
    };

    const isFinished = currentIndex >= cards.length;

    return {
        cards,
        currentCard,
        currentIndex,
        flipped,
        progress,
        isFinished,
        toggleFlip,
        submitReview,
        reset,
    };
};
