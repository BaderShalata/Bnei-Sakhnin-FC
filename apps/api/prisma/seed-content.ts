/**
 * Development content.
 *
 * Obviously-placeholder articles in Arabic, Hebrew and English (DATABASE_ERD.md §14).
 * One is deliberately Arabic-only, to exercise the locale fallback path — a feed where
 * every article happens to exist in every language never tests what happens when it does
 * not, which is the normal case in practice.
 *
 *   npm run db:seed-content -w @sakhnin/api
 */
import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';

const prisma = new PrismaClient();

const CATEGORIES = [
  { slug: 'news', ar: 'أخبار', he: 'חדשות', en: 'News' },
  { slug: 'match-reports', ar: 'تقارير المباريات', he: 'דוחות משחק', en: 'Match reports' },
  { slug: 'club', ar: 'النادي', he: 'המועדון', en: 'Club' },
];

const ARTICLES = [
  {
    slug: 'sakhnin-prepare-for-the-new-season',
    category: 'news',
    featured: true,
    daysAgo: 1,
    ar: {
      title: 'بني سخنين يستعد للموسم الجديد',
      summary: 'انطلاق التدريبات في ملعب الدوحة استعدادًا لانطلاق الموسم.',
      body: 'هذا محتوى تجريبي. بدأ الفريق تدريباته في ملعب الدوحة استعدادًا للموسم الجديد، بمشاركة جميع اللاعبين والجهاز الفني.\n\nسيتم استبدال هذا النص بمحتوى حقيقي من فريق التحرير في النادي.',
    },
    he: {
      title: 'בני סכנין נערכת לעונה החדשה',
      summary: 'האימונים נפתחו באצטדיון דוחא לקראת פתיחת העונה.',
      body: 'זהו תוכן זמני. הקבוצה פתחה את אימוניה באצטדיון דוחא לקראת העונה החדשה.\n\nהטקסט יוחלף בתוכן אמיתי מצוות התוכן של המועדון.',
    },
    en: {
      title: 'Bnei Sakhnin prepare for the new season',
      summary: 'Training has begun at Doha Stadium ahead of the season opener.',
      body: 'This is placeholder content. The squad has begun training at Doha Stadium ahead of the new season, with the full squad and coaching staff in attendance.\n\nThis text will be replaced with real content by the club editorial team.',
    },
  },
  {
    slug: 'doha-stadium-improvements',
    category: 'club',
    featured: false,
    daysAgo: 4,
    ar: {
      title: 'تحسينات في ملعب الدوحة',
      summary: 'أعمال صيانة وتحسين في المدرجات قبل بداية الموسم.',
      body: 'هذا محتوى تجريبي يوضح كيفية عرض المقالات في التطبيق.\n\nيشمل ذلك النصوص الطويلة والفقرات المتعددة.',
    },
    he: {
      title: 'שיפורים באצטדיון דוחא',
      summary: 'עבודות תחזוקה ושיפור ביציעים לקראת פתיחת העונה.',
      body: 'זהו תוכן זמני הממחיש כיצד מוצגות כתבות באפליקציה.',
    },
    en: {
      title: 'Improvements at Doha Stadium',
      summary: 'Maintenance and upgrades to the stands ahead of the season.',
      body: 'This is placeholder content demonstrating how articles render in the app.\n\nIt includes longer text and multiple paragraphs.',
    },
  },
  {
    // Arabic only — on purpose. This is the article that proves the fallback works.
    slug: 'shabab-alsakhnin-academy',
    category: 'club',
    featured: false,
    daysAgo: 7,
    ar: {
      title: 'أكاديمية الشباب تفتح أبوابها',
      summary: 'مقال متوفر بالعربية فقط — لاختبار سلوك اللغة البديلة.',
      body: 'هذا المقال موجود بالعربية فقط، عن قصد. يجب أن يظهر لقارئ الإنجليزية أو العبرية بالعربية، مع الإشارة إلى أن اللغة ليست المطلوبة — وليس كبطاقة فارغة.',
    },
  },
  {
    slug: 'ticket-information-for-supporters',
    category: 'news',
    featured: false,
    daysAgo: 11,
    ar: {
      title: 'معلومات التذاكر للجماهير',
      summary: 'كيفية الحصول على تذاكر المباريات.',
      body: 'هذا محتوى تجريبي حول التذاكر. سيتم تفعيل بيع التذاكر داخل التطبيق في مرحلة لاحقة.',
    },
    he: {
      title: 'מידע על כרטיסים לאוהדים',
      summary: 'כיצד להשיג כרטיסים למשחקים.',
      body: 'תוכן זמני בנוגע לכרטיסים. מכירת כרטיסים באפליקציה תופעל בשלב מאוחר יותר.',
    },
    en: {
      title: 'Ticket information for supporters',
      summary: 'How to get tickets for matches.',
      body: 'Placeholder content about tickets. In-app ticket sales arrive in a later phase.',
    },
  },
];

async function main(): Promise<void> {
  console.log('Seeding development content…');

  const categoryIds = new Map<string, string>();
  for (const category of CATEGORIES) {
    const row = await prisma.category.upsert({
      where: { slug: category.slug },
      update: {},
      create: { id: randomUUID(), slug: category.slug },
    });
    categoryIds.set(category.slug, row.id);

    for (const locale of ['ar', 'he', 'en'] as const) {
      await prisma.categoryTranslation.upsert({
        where: { categoryId_locale: { categoryId: row.id, locale } },
        update: { name: category[locale] },
        create: { categoryId: row.id, locale, name: category[locale] },
      });
    }
  }
  console.log(`  ${CATEGORIES.length} categories`);

  for (const article of ARTICLES) {
    const publishedAt = new Date(Date.now() - article.daysAgo * 24 * 60 * 60 * 1000);
    const row = await prisma.article.upsert({
      where: { slug: article.slug },
      update: { status: 'published', publishedAt, isFeatured: article.featured },
      create: {
        id: randomUUID(),
        slug: article.slug,
        categoryId: categoryIds.get(article.category) ?? null,
        status: 'published',
        publishedAt,
        isFeatured: article.featured,
      },
    });

    for (const locale of ['ar', 'he', 'en'] as const) {
      const text = article[locale];
      if (!text) continue;
      await prisma.articleTranslation.upsert({
        where: { articleId_locale: { articleId: row.id, locale } },
        update: { title: text.title, summary: text.summary, body: text.body },
        create: {
          articleId: row.id,
          locale,
          title: text.title,
          summary: text.summary,
          body: text.body,
        },
      });
    }

    const langs = (['ar', 'he', 'en'] as const).filter((l) => article[l]).join(', ');
    console.log(`  ${article.slug.padEnd(38)} [${langs}]`);
  }

  console.log('Done.');
}

main()
  .catch((e: unknown) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => void prisma.$disconnect());
