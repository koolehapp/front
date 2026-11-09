import styles from './Button.module.css';
import clsx from 'clsx';

export default function Button({
  type = 'button',
  variant = 'primary',
  size,
  fullWidth = true,
  className,
  children,
  loading = false,
  loadingType: _loadingType,
  ...props
}) {
  const { disabled, ...restProps } = props;

  return (
    <button
      type={type}
      className={clsx(
        styles.btn,
        styles[variant],
        size && styles[size],
        fullWidth ? styles.fullWidth : styles.autoWidth,
        loading && styles.loading,
        className
      )}
      disabled={disabled || loading}
      aria-busy={loading}
      {...restProps}
    >
      <span className={clsx(styles.content, loading && styles.contentHidden)}>
        {children}
      </span>
      {loading && <span className={styles.spinner} aria-hidden="true" />}
    </button>
  );
}
