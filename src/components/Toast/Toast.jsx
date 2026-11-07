import { useContext } from 'react';
import { ToastContext } from '../../contexts/toast-context';
import styles from './Toast.module.css';
import clsx from 'clsx';

export default function Toast() {
  const { message, visible, type = 'info' } = useContext(ToastContext);

  return (
    <div className={clsx(styles.toast, visible && styles.visible, styles[type])}>
      {message}
    </div>
  );
}
