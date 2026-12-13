'use client';

import { useRef, useState } from 'react';

import { confirmImageUpload, requestImageUpload } from './actions';
import styles from './content.module.css';

const ACCEPTED = 'image/jpeg,image/png,image/webp,image/avif';
const MAX_BYTES = 8 * 1024 * 1024;

interface Props {
  initialUrl?: string | null;
  initialAssetId?: string | null;
  /**
   * The form field the confirmed asset id is written to. Articles call it
   * `coverImageId`; people have a `photoAssetId`. Naming a staff photo after an article's
   * cover would have been a small lie that the next reader has to untangle.
   */
  name?: string;
  /** Raised whenever an upload starts or finishes, so the form can block submission. */
  onBusyChange?: (busy: boolean) => void;
}

/**
 * Cover image upload.
 *
 * The three steps are deliberately visible in the code because each can fail differently:
 * ask the API for a ticket, PUT the bytes straight to storage, then ask the API to verify
 * them. Only the third step decides whether the image is usable — the second succeeding
 * means only that storage accepted the bytes, not that they are an image.
 *
 * A failure at any step leaves `coverImageId` unset and says so. The Phase 0 audit found
 * the legacy admin saving an article after a failed media upload while showing a success
 * screen; the equivalent here would be an editor publishing without the image they thought
 * they had attached.
 */
export function ImageField({
  initialUrl,
  initialAssetId,
  name = 'coverImageId',
  onBusyChange,
}: Props) {
  const [assetId, setAssetId] = useState(initialAssetId ?? '');
  const [previewUrl, setPreviewUrl] = useState(initialUrl ?? '');
  const [altAr, setAltAr] = useState('');
  const [altEn, setAltEn] = useState('');
  const [status, setStatus] = useState<'idle' | 'uploading' | 'done'>('idle');
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const setBusy = (busy: boolean) => {
    setStatus(busy ? 'uploading' : 'idle');
    onBusyChange?.(busy);
  };

  async function upload(file: File) {
    setError(null);

    // Checked here as well as in the API. Not as a security control — the API is the
    // control — but so an 8 MB mistake fails instantly instead of after the upload.
    if (file.size > MAX_BYTES) {
      setError(`Images must be under ${MAX_BYTES / 1024 / 1024} MB.`);
      return;
    }
    if (!altAr.trim() && !altEn.trim()) {
      setError('Add alternative text first — it is required before an image can be used.');
      return;
    }

    setBusy(true);
    try {
      const { ticket, error: ticketError } = await requestImageUpload(file.type, file.size);
      if (!ticket) {
        setError(ticketError ?? 'Could not start the upload.');
        return;
      }

      const put = await fetch(ticket.uploadUrl, {
        method: 'PUT',
        body: file,
        headers: { 'Content-Type': file.type },
      });
      if (!put.ok) {
        setError(`Upload failed (${put.status}). The image was not attached.`);
        return;
      }

      const { url, error: confirmError } = await confirmImageUpload(ticket.assetId, {
        ar: altAr,
        en: altEn,
      });
      if (!url) {
        setError(confirmError ?? 'The image could not be verified.');
        return;
      }

      setAssetId(ticket.assetId);
      setPreviewUrl(url);
      setStatus('done');
    } catch {
      setError('Upload failed. The image was not attached.');
    } finally {
      onBusyChange?.(false);
      if (status !== 'done') setStatus('idle');
    }
  }

  return (
    <fieldset className={styles.imageField}>
      <legend className={styles.label}>Cover image</legend>

      {/* A plain <img>, not next/image: the URL is a short-lived signed link to object
          storage, so it would have to be host-allowlisted and would expire inside the
          optimiser's cache. This is an editor preview seen by a handful of staff, not a
          public-facing image. */}
      {previewUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={previewUrl} alt={altEn || altAr || ''} className={styles.preview} />
      )}

      {/* Alt text first, and required before the file picker does anything. Asking for it
          after the upload is how it ends up as "image" or blank. */}
      <label className={styles.field}>
        <span className={styles.label}>Alternative text (Arabic)</span>
        <input
          dir="rtl"
          value={altAr}
          onChange={(e) => setAltAr(e.target.value)}
          className={styles.input}
          maxLength={300}
        />
      </label>
      <label className={styles.field}>
        <span className={styles.label}>Alternative text (English)</span>
        <input
          value={altEn}
          onChange={(e) => setAltEn(e.target.value)}
          className={styles.input}
          maxLength={300}
        />
      </label>
      <p className={styles.hint}>
        Describe what the image shows, for supporters using a screen reader. At least one
        language is required.
      </p>

      <input
        ref={fileRef}
        type="file"
        accept={ACCEPTED}
        className={styles.file}
        disabled={status === 'uploading'}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void upload(file);
        }}
      />

      <input type="hidden" name={name} value={assetId} />

      <p role="alert" aria-live="polite" className={styles.error}>
        {error ?? ''}
      </p>
      {status === 'uploading' && <p className={styles.hint}>Uploading…</p>}
      {status === 'done' && <p className={styles.saved}>Image attached</p>}
    </fieldset>
  );
}
