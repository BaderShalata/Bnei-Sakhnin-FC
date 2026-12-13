/**
 * Development videos — DEV DEMO, and labelled as such in all three languages.
 *
 * The club has supplied no footage yet, so these point at well-known public test streams
 * instead: adaptive HLS and progressive MP4, long and very short, from five unrelated
 * hosts so one outage does not empty the tab. Every title says it is a demo, so nobody
 * mistakes one for club content in a screenshot.
 *
 * Google's `gtv-videos-bucket` samples, which most tutorials still use, stopped answering
 * anonymous requests (AccessDenied) — checked on 30 November 2026, along with the
 * durations below, which were read from the streams themselves.
 *
 * No thumbnails, on purpose: a video without a picture is the case the app must draw well
 * (the club's horse), so the demo data exercises it on every card.
 *
 * Run by `npm run db:seed-content -w @sakhnin/api`, after the articles. Idempotent: the
 * stream address identifies a demo video, so a second run updates rather than duplicates.
 */
import type { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';

interface VideoText {
  title: string;
  description?: string;
}

const VIDEOS: {
  sourceUrl: string;
  durationSeconds: number;
  daysAgo: number;
  featured: boolean;
  ar: VideoText;
  he: VideoText;
  en: VideoText;
}[] = [
  {
    // Mux's public test stream. Big Buck Bunny © Blender Foundation, CC BY 3.0.
    sourceUrl: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
    durationSeconds: 635,
    daysAgo: 0,
    featured: true,
    ar: {
      title: 'عرض تجريبي للتطوير: بيغ باك باني — بث HLS متكيّف',
      description:
        'بث اختباري عام لأغراض التطوير، وليس من مواد النادي. بيغ باك باني © مؤسسة بلندر، برخصة CC BY 3.0.',
    },
    he: {
      title: 'הדגמת פיתוח: ביג באק באני — שידור HLS מסתגל',
      description:
        'שידור בדיקה ציבורי לצורכי פיתוח, לא תוכן של המועדון. ביג באק באני © קרן בלנדר, ברישיון CC BY 3.0.',
    },
    en: {
      title: 'DEV DEMO: Big Buck Bunny — adaptive HLS stream',
      description:
        'A public test stream for development, not club footage. Big Buck Bunny © Blender Foundation, CC BY 3.0.',
    },
  },
  {
    // Unified Streaming's public demo. Tears of Steel © Blender Foundation, CC BY 3.0.
    sourceUrl:
      'https://demo.unified-streaming.com/k8s/features/stable/video/tears-of-steel/tears-of-steel.ism/.m3u8',
    durationSeconds: 734,
    daysAgo: 2,
    featured: false,
    ar: {
      title: 'عرض تجريبي للتطوير: دموع من فولاذ — بث HLS',
      description:
        'بث اختباري عام لأغراض التطوير، وليس من مواد النادي. دموع من فولاذ © مؤسسة بلندر، برخصة CC BY 3.0.',
    },
    he: {
      title: 'הדגמת פיתוח: דמעות של פלדה — שידור HLS',
      description:
        'שידור בדיקה ציבורי לצורכי פיתוח, לא תוכן של המועדון. דמעות של פלדה © קרן בלנדר, ברישיון CC BY 3.0.',
    },
    en: {
      title: 'DEV DEMO: Tears of Steel — HLS stream',
      description:
        'A public test stream for development, not club footage. Tears of Steel © Blender Foundation, CC BY 3.0.',
    },
  },
  {
    // A sample from Flutter's own documentation for video_player. Four seconds, so the
    // end of playback can be checked without waiting for it.
    sourceUrl: 'https://flutter.github.io/assets-for-api-docs/assets/videos/bee.mp4',
    durationSeconds: 4,
    daysAgo: 3,
    featured: false,
    ar: {
      title: 'عرض تجريبي للتطوير: نحلة — مقطع MP4 قصير',
      description: 'مقطع نموذجي من توثيق Flutter لاختبار التشغيل. ليس من مواد النادي.',
    },
    he: {
      title: 'הדגמת פיתוח: דבורה — קליפ MP4 קצר',
      description: 'קליפ לדוגמה מהתיעוד של Flutter, לבדיקת ניגון. לא תוכן של המועדון.',
    },
    en: {
      title: 'DEV DEMO: Bee — short MP4 clip',
      description:
        'A sample clip from the Flutter documentation, to test playback. Not club footage.',
    },
  },
  {
    // Apple's HLS example: fragmented MP4 segments and several renditions.
    sourceUrl:
      'https://devstreaming-cdn.apple.com/videos/streaming/examples/img_bipbop_adv_example_fmp4/master.m3u8',
    durationSeconds: 600,
    daysAgo: 5,
    featured: false,
    ar: {
      title: 'عرض تجريبي للتطوير: نمط اختبار من Apple — بث HLS',
      description: 'بث Apple النموذجي العام لاختبار التشغيل المتكيّف. ليس من مواد النادي.',
    },
    he: {
      title: 'הדגמת פיתוח: תבנית בדיקה של Apple — שידור HLS',
      description: 'שידור הדוגמה הציבורי של Apple, לבדיקת ניגון מסתגל. לא תוכן של המועדון.',
    },
    en: {
      title: 'DEV DEMO: Apple test pattern — HLS stream',
      description: 'Apple’s public HLS example, to test adaptive playback. Not club footage.',
    },
  },
  {
    // No description in any language: the player must look right without one.
    sourceUrl: 'https://flutter.github.io/assets-for-api-docs/assets/videos/butterfly.mp4',
    durationSeconds: 8,
    daysAgo: 8,
    featured: false,
    ar: { title: 'عرض تجريبي للتطوير: فراشة — مقطع MP4 قصير' },
    he: { title: 'הדגמת פיתוח: פרפר — קליפ MP4 קצר' },
    en: { title: 'DEV DEMO: Butterfly — short MP4 clip' },
  },
  {
    // The ExoPlayer team's public test media. The index sits at the end of this file, so
    // it also proves a progressive MP4 that is not optimised for streaming still plays.
    sourceUrl:
      'https://storage.googleapis.com/exoplayer-test-media-0/BigBuckBunny_320x180.mp4',
    durationSeconds: 596,
    daysAgo: 12,
    featured: false,
    ar: {
      title: 'عرض تجريبي للتطوير: بيغ باك باني — ملف MP4 كامل',
      description:
        'ملف اختبار عام لأغراض التطوير، وليس من مواد النادي. بيغ باك باني © مؤسسة بلندر، برخصة CC BY 3.0.',
    },
    he: {
      title: 'הדגמת פיתוח: ביג באק באני — קובץ MP4 מלא',
      description:
        'קובץ בדיקה ציבורי לצורכי פיתוח, לא תוכן של המועדון. ביג באק באני © קרן בלנדר, ברישיון CC BY 3.0.',
    },
    en: {
      title: 'DEV DEMO: Big Buck Bunny — progressive MP4',
      description:
        'A public test file for development, not club footage. Big Buck Bunny © Blender Foundation, CC BY 3.0.',
    },
  },
];

export async function seedVideos(prisma: PrismaClient): Promise<void> {
  for (const video of VIDEOS) {
    const publishedAt = new Date(Date.now() - video.daysAgo * 24 * 60 * 60 * 1000);
    const existing = await prisma.video.findFirst({
      where: { sourceUrl: video.sourceUrl },
      select: { id: true },
    });
    const id = existing?.id ?? randomUUID();
    const row = await prisma.video.upsert({
      where: { id },
      update: {
        status: 'published',
        publishedAt,
        durationSeconds: video.durationSeconds,
        isFeatured: video.featured,
      },
      create: {
        id,
        status: 'published',
        publishedAt,
        sourceUrl: video.sourceUrl,
        durationSeconds: video.durationSeconds,
        isFeatured: video.featured,
      },
    });

    for (const locale of ['ar', 'he', 'en'] as const) {
      const text = video[locale];
      const description = text.description ?? null;
      await prisma.videoTranslation.upsert({
        where: { videoId_locale: { videoId: row.id, locale } },
        update: { title: text.title, description },
        create: { videoId: row.id, locale, title: text.title, description },
      });
    }
  }
  console.log(`  ${VIDEOS.length} DEV DEMO videos`);
}
