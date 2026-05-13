import styles from "./Flashcard.module.css";
import clsx from "clsx";

export default function Flashcard({ front, back, flipped, onFlip }) {
    return (
        <div className={styles.wrapper} onClick={onFlip}>
            <div className={clsx(styles.card, flipped && styles.flipped)}>
                <div className={clsx(styles.face, styles.front)}>
                    {front}
                    <span className={styles.hint}>کلیک یا Space برای پاسخ</span>
                </div>
                <div className={clsx(styles.face, styles.back)}>{back}</div>
            </div>
        </div>
    );
}
