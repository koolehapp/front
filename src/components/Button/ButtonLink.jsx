import { Link } from 'react-router-dom';
import clsx from 'clsx';
import styles from './Button.module.css';

export default function ButtonLink({ to, href, variant = 'outline', size = 'sm', fullWidth = false, className, children, ...props }) {
  const Component = href ? 'a' : Link;
  return <Component
    {...(href ? { href } : { to })}
    className={clsx(styles.btn, styles.link, styles[variant], size && styles[size], fullWidth ? styles.fullWidth : styles.autoWidth, className)}
    {...props}
  >{children}</Component>;
}
