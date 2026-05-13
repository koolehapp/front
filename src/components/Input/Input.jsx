import styles from './Input.module.css';
import clsx from 'clsx';

export default function Input({ className, ...props }) {
  return (
    <input 
      className={clsx(styles.input, className)} 
      {...props} 
    />
  );
}