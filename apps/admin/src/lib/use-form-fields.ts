'use client';

import { useState, type ChangeEvent } from 'react';

/**
 * Keeps editor fields controlled, so a rejected submit does not erase what was typed.
 *
 * React resets uncontrolled fields inside a `<form action={…}>` once the action returns —
 * including when the action returns a validation error rather than succeeding. In these
 * editors that meant an editor who forgot a short name got a clear message *and* an empty
 * form: three languages of typed text, gone, with the mistake still to correct.
 *
 * Holding the values in state makes the reset a no-op, because React renders them back.
 *
 * Verified in a browser, not assumed: submitting the staff editor with a name and no role
 * title used to come back with every field blank.
 */
export function useFormFields(initial: Record<string, string>) {
  const [values, setValues] = useState(initial);

  return {
    values,
    /** Spread onto an input, textarea or select: `<input {...bind('slug')} />`. */
    bind(name: string) {
      return {
        name,
        value: values[name] ?? '',
        onChange(
          event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>,
        ) {
          const next = event.target.value;
          setValues((current) => ({ ...current, [name]: next }));
        },
      };
    },
  };
}

/** The same, for a checkbox — `checked` rather than `value`. */
export function useFormFlag(name: string, initial: boolean) {
  const [checked, setChecked] = useState(initial);
  return {
    checked,
    props: {
      name,
      type: 'checkbox' as const,
      checked,
      onChange(event: ChangeEvent<HTMLInputElement>) {
        setChecked(event.target.checked);
      },
    },
  };
}
