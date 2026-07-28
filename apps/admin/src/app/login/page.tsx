import type { Metadata } from 'next';
import { LoginForm } from './login-form';
import styles from './login.module.css';

export const metadata: Metadata = { title: 'Sign in — Sakhnin FC Administration' };

export default function LoginPage() {
  return (
    <main className={styles.page}>
      <div className={styles.card}>
        <div className={styles.brand} aria-hidden="true" />
        <h1 className={styles.title}>Sakhnin FC</h1>
        <p className={styles.subtitle}>Staff administration</p>
        <LoginForm />
      </div>
    </main>
  );
}
