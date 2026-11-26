import styles from './Skeleton.module.css';

export default function Skeleton() {
  return <div className={styles.placeholder} aria-hidden="true"><span /><span /></div>;
}
