import styles from './Loader.module.css';
import clsx from 'clsx';

export default function Loader({ size = 'medium' }) {
  return (
    <div className={styles.container}>
      <div className={clsx(styles.loader, size === 'small' && styles.small)} />
    </div>
  );
}
