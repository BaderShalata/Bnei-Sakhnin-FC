'use client';

import { useActionState } from 'react';
import { login, type LoginState } from '@/app/actions/auth';
import styles from './login.module.css';

const initial: LoginState = {};

export function LoginForm() {
  const [state, formAction, pending] = useActionState(login, initial);

  return (
    <form action={formAction} className={styles.form}>
      <label className={styles.label} htmlFor="email">
        Email address
      </label>
      <input
        id="email"
        name="email"
        type="email"
        autoComplete="username"
        required
        className={styles.input}
        // Errors are announced, not merely coloured.
        aria-describedby={state.error ? 'login-error' : undefined}
        aria-invalid={state.error ? true : undefined}
      />

      <label className={styles.label} htmlFor="password">
        Password
      </label>
      <input
        id="password"
        name="password"
        type="password"
        autoComplete="current-password"
        required
        className={styles.input}
        aria-describedby={state.error ? 'login-error' : undefined}
        aria-invalid={state.error ? true : undefined}
      />

      {/* aria-live so a screen reader announces the failure without the field moving
          focus, which would lose the operator's place. */}
      <p id="login-error" role="alert" aria-live="polite" className={styles.error}>
        {state.error ?? ''}
      </p>

      <button type="submit" className={styles.submit} disabled={pending}>
        {pending ? 'Signing in…' : 'Sign in'}
      </button>
    </form>
  );
}
