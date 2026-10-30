import { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { useApi } from "../../hooks/useApi";
import { useStudy } from "../../hooks/useStudy";
import { useToast } from "../../hooks/useToast";
import Flashcard from "../../components/Flashcard/Flashcard";
import Button from "../../components/Button/Button";
import Loader from "../../components/Loader/Loader";
import styles from "./Study.module.css";

export default function Study() {
    const { code } = useParams();
    const navigate = useNavigate();
    const location = useLocation();
    const { backendApi } = useApi();
    const { showToast } = useToast();
    const [loading, setLoading] = useState(true);
    const prefetchedCards = location.state?.prefetchedCards;
    const prefetchedDeckCode = location.state?.prefetchedDeckCode ?? null;

    const {
        currentCard,
        flipped,
        progress,
        isFinished,
        toggleFlip,
        submitReview,
        reset,
    } = useStudy();

    const fetchCards = async () => {
        setLoading(true);
        try {
            const cards = code
                ? await backendApi.study.dueCardsByDeck(code)
                : await backendApi.study.dueCards();

            if (!cards || cards.length === 0) {
                showToast("کارتی برای مرور وجود ندارد", "info");
                navigate("/");
                return;
            }

            reset(cards);
        } catch (err) {
            showToast(err.message, "error");
            navigate("/");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        const hasPrefetchedCards =
            Array.isArray(prefetchedCards) && prefetchedCards.length > 0;
        const prefetchMatchesRoute = code
            ? String(prefetchedDeckCode) === String(code)
            : prefetchedDeckCode === null;

        if (hasPrefetchedCards && prefetchMatchesRoute) {
            reset(prefetchedCards);
            setLoading(false);
            return;
        }

        fetchCards();
    }, [code, prefetchedCards, prefetchedDeckCode]);

    const handleClose = () => {
        navigate("/");
    };

    const handleKeyDown = useCallback((e) => {
        if (e.code === "Space") {
            e.preventDefault();
            toggleFlip();
        } else if (e.key === "ArrowRight" || e.key === "k") {
            e.preventDefault();
            if (currentCard && flipped) {
                submitReview(true);
            }
        } else if (e.key === "ArrowLeft" || e.key === "j") {
            e.preventDefault();
            if (currentCard && flipped) {
                submitReview(false);
            }
        }
    }, [currentCard, flipped, toggleFlip, submitReview]);

    useEffect(() => {
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [handleKeyDown]);

    if (loading) {
        return <Loader />;
    }

    if (isFinished) {
        return (
            <div className={styles.completed}>
                <div className={styles.emoji}>🎉</div>
                <h2 className={styles.completedTitle}>پایان مرور!</h2>
                <p className={styles.completedText}>
                    تمام کارت‌های این بخش را مرور کردید.
                </p>
                <Button onClick={handleClose}>بازگشت به داشبورد</Button>
            </div>
        );
    }

    return (
        <>
            <div className={styles.header}>
                <button className={styles.closeBtn} onClick={handleClose}>
                    &times;
                </button>
                <span className={styles.counter}>
                    {currentCard
                        ? `${currentCard.index + 1} / ${currentCard.total}`
                        : null}
                </span>
            </div>

            <div className={styles.progressBar}>
                <div
                    className={styles.fill}
                    style={{ width: `${progress}%` }}
                />
            </div>

            {currentCard && (
                <>
                    <Flashcard
                        front={currentCard.front}
                        back={currentCard.back}
                        flipped={flipped}
                        onFlip={toggleFlip}
                    />
                    {flipped && (
                        <div className={styles.actions}>
                            <Button
                                variant="danger"
                                onClick={() => submitReview(false)}
                            >
                                بلد نبودم
                            </Button>
                            <Button
                                variant="primary"
                                onClick={() => submitReview(true)}
                            >
                                بلد بودم
                            </Button>
                        </div>
                    )}
                </>
            )}
        </>
    );
}
