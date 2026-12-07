/**
 * Development content — realistic articles built from the club's real summer, not
 * lorem-ipsum with a football accent.
 *
 * Every fact in these articles is sourced: the Toto Cup group games, the Hungary
 * training-camp result, the summer signings, the fixture list and the coaching staff all
 * check out against the Israeli sports press (sport5, walla, one.co.il) and Transfermarkt
 * as of August 2026. The articles themselves are written for the club's own app — a club
 * media voice, not wire copy — which is the one thing here that is invented.
 *
 * One article is deliberately Arabic-only, to exercise the locale fallback path — a feed
 * where every article happens to exist in every language never tests what happens when it
 * does not, and Arabic-first publishing is exactly how this club's media actually works.
 *
 * The DEV DEMO videos are seeded here too, from seed-videos.ts, so the command CI and a
 * developer already run fills the Videos tab as well.
 *
 *   npm run db:seed-content -w @sakhnin/api
 */
import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';

import { seedVideos } from './seed-videos';

const prisma = new PrismaClient();

const CATEGORIES = [
  { slug: 'news', ar: 'أخبار', he: 'חדשות', en: 'News' },
  { slug: 'match-reports', ar: 'تقارير المباريات', he: 'דוחות משחק', en: 'Match reports' },
  { slug: 'club', ar: 'النادي', he: 'המועדון', en: 'Club' },
  // The Sakhnin Junior page lists this category. A migration also creates it, so it exists
  // in databases this seed never runs against.
  { slug: 'sakhnin-junior', ar: 'سخنين جونيور', he: 'סכנין ג׳וניור', en: 'Sakhnin Junior' },
];

/** Slugs from the placeholder era, retired the first time this seed runs against them. */
const RETIRED_SLUGS = [
  'sakhnin-prepare-for-the-new-season',
  'doha-stadium-improvements',
  'shabab-alsakhnin-academy',
  'ticket-information-for-supporters',
];

interface ArticleText {
  title: string;
  summary: string;
  body: string;
}

const ARTICLES: {
  slug: string;
  category: string;
  featured: boolean;
  daysAgo: number;
  ar: ArticleText;
  he?: ArticleText;
  en?: ArticleText;
}[] = [
  {
    // Real fixture: Toto Cup Group A, 8 Aug 2026, 20:30 at the Doha Stadium.
    //   https://www.sport5.co.il/articles.aspx?FolderID=282&docID=555663
    slug: 'toto-cup-sakhnin-host-maccabi-haifa',
    category: 'news',
    featured: true,
    daysAgo: 0,
    ar: {
      title: 'الليلة على ملعب الدوحة: سخنين يستضيف مكابي حيفا في كأس التوتو',
      summary:
        'صافرة البداية عند الساعة 20:30 في ختام دور المجموعات، والفرصة الأخيرة أمام أبوكسيس لتجربة تشكيلته قبل انطلاق الدوري.',
      body: 'يستضيف بني سخنين مساء اليوم فريق مكابي حيفا على ملعب الدوحة ضمن المجموعة الأولى من كأس التوتو، في آخر اختبار جدي قبل انطلاق الموسم الجديد بعد أسبوعين.\n\nويدخل الفريق المباراة بعد الخسارة الضيقة أمام عيروني كريات شمونه بهدف دون رد يوم الثلاثاء، ومن المتوقع أن يواصل المدير الفني يوسي أبوكسيس تجريب الوجوه الجديدة، وعلى رأسها موديستاس فوروبيوفاس وكارليتوس في خط الوسط.\n\nوتُعد المواجهة بروفة أخيرة قبل افتتاح الدوري الممتاز يوم 22 آب أمام مكابي نتانيا خارج الأرض، على أن يكون الافتتاح البيتي أمام مكابي بيتح تكفا في 29 آب على ملعب الدوحة.',
    },
    he: {
      title: 'הערב באצטדיון דוחא: סכנין מארחת את מכבי חיפה בגביע הטוטו',
      summary:
        'שריקת הפתיחה ב-20:30 בסיום שלב הבתים — ההזדמנות האחרונה של אבוקסיס לבחון את ההרכב לפני פתיחת הליגה.',
      body: 'בני סכנין מארחת הערב את מכבי חיפה באצטדיון דוחא במסגרת בית א׳ בגביע הטוטו — המבחן הרציני האחרון לפני פתיחת העונה בעוד שבועיים.\n\nהקבוצה מגיעה למשחק אחרי הפסד 0:1 לעירוני קרית שמונה ביום שלישי, ויוסי אבוקסיס צפוי להמשיך לבחון את הרכש הקיץ — ובראשו מודסטס וורוביובס וקרליטוס בקישור.\n\nמדובר בחזרה גנרלית לקראת פתיחת ליגת העל ב-22 באוגוסט בחוץ מול מכבי נתניה; משחק הבית הראשון ייערך ב-29 באוגוסט מול מכבי פתח תקווה בדוחא.',
    },
    en: {
      title: 'Tonight at the Doha Stadium: Sakhnin host Maccabi Haifa in the Toto Cup',
      summary:
        'Kick-off at 20:30 as the group stage closes — the last chance for Abukasis to test his side before the league starts.',
      body: 'Bnei Sakhnin host Maccabi Haifa at the Doha Stadium tonight in Toto Cup Group A — the last serious test before the season begins in two weeks.\n\nThe side goes into the game off the back of a narrow 1–0 defeat at Ironi Kiryat Shmona on Tuesday, and head coach Yossi Abukasis is expected to keep trialling his summer arrivals, with Modestas Vorobjovas and Carlitos leading the new-look midfield.\n\nIt is the final dress rehearsal before the Premier League opener away at Maccabi Netanya on 22 August; the first home league match follows on 29 August against Maccabi Petah Tikva at the Doha.',
    },
  },
  {
    // Real fixture list, published July 2026; season tickets per sakhninfc.com.
    //   https://www.sport5.co.il/articles.aspx?FolderID=64&docID=547932
    slug: 'league-opener-at-netanya-august-22',
    category: 'news',
    featured: false,
    daysAgo: 2,
    ar: {
      title: 'العد التنازلي: انطلاقة الموسم في 22 آب أمام مكابي نتانيا',
      summary:
        'الجولة الأولى خارج الأرض، والافتتاح البيتي أمام مكابي بيتح تكفا في 29 آب — والاشتراكات الموسمية قريبًا.',
      body: 'حدد اتحاد الكرة موعد انطلاق الدوري الممتاز لموسم 2026/27، حيث يفتتح بني سخنين مشواره يوم السبت 22 آب بمواجهة مكابي نتانيا على ملعبها.\n\nويعود الفريق إلى جمهوره سريعًا: الافتتاح البيتي يوم 29 آب أمام مكابي بيتح تكفا على ملعب الدوحة، تليه مواجهة قوية أمام بيتار القدس في 5 أيلول على أرضنا أيضًا.\n\nوأعلن النادي أن حملة الاشتراكات الموسمية ستنطلق قريبًا، وتشمل جميع مباريات الفريق البيتية. التفاصيل الكاملة ستُنشر عبر التطبيق فور فتح باب البيع.',
    },
    he: {
      title: 'הספירה לאחור: העונה נפתחת ב-22 באוגוסט מול מכבי נתניה',
      summary:
        'המחזור הראשון בחוץ, ופתיחת הבית מול מכבי פתח תקווה ב-29 באוגוסט — והמנויים בקרוב.',
      body: 'ההתאחדות פרסמה את לוח המשחקים לעונת 2026/27: בני סכנין תפתח את העונה בשבת, 22 באוגוסט, במשחק חוץ מול מכבי נתניה.\n\nהחזרה הביתה מהירה — פתיחת הבית ב-29 באוגוסט מול מכבי פתח תקווה באצטדיון דוחא, ומיד אחריה מחכה בית"ר ירושלים אצלנו ב-5 בספטמבר.\n\nהמועדון הודיע כי מכירת המנויים לעונה תיפתח בקרוב ותכלול את כל משחקי הבית. הפרטים המלאים יפורסמו באפליקציה עם פתיחת המכירה.',
    },
    en: {
      title: 'Countdown: the season opens on 22 August at Maccabi Netanya',
      summary:
        'Round one is on the road; the home opener against Maccabi Petah Tikva follows on 29 August — with season tickets coming soon.',
      body: 'The FA has published the 2026/27 fixture list: Bnei Sakhnin open the season on Saturday 22 August away at Maccabi Netanya.\n\nThe return home is quick — the home opener is on 29 August against Maccabi Petah Tikva at the Doha Stadium, followed immediately by Beitar Jerusalem in Sakhnin on 5 September.\n\nThe club has announced that season tickets go on sale soon, covering every home match of the campaign. Full details will be published in the app the moment sales open.',
    },
  },
  {
    // Abukasis appointed Feb 2026, contracted through 26/27; Doukhi chairman.
    //   https://sport1.maariv.co.il/israeli-soccer/ligat-haal/article/1783952/
    //   https://www.sport5.co.il/articles.aspx?FolderID=64&docID=555376
    slug: 'abukasis-new-path-2026-27',
    category: 'club',
    featured: false,
    daysAgo: 6,
    ar: {
      title: 'طريق جديد: أبوكسيس يقود المشروع ودوخي رئيسًا للإدارة',
      summary:
        'بعد موسم صعب أُنهي في المركز الحادي عشر، النادي يدخل 2026/27 بجهاز مستقر وإدارة جديدة وثمانية تعاقدات.',
      body: 'يدخل بني سخنين موسم 2026/27 بمشروع واضح المعالم: يوسي أبوكسيس، الذي تسلّم المهمة في شباط الماضي في ولايته الثانية مع النادي، يقود الفريق بعقد يمتد حتى نهاية الموسم، فيما تسلّم خالد دوخي رئاسة الإدارة ضمن إعادة هيكلة صيفية شاملة.\n\nوأنهى الفريق الموسم الماضي في المركز الحادي عشر بعد ملحق هبوط طويل، وهو ما دفع الإدارة إلى حسم ملفات التعاقدات مبكرًا: ثمانية لاعبين جدد انضموا هذا الصيف، بينهم لاعبون دوليون في مراكز الحراسة والدفاع والوسط.\n\n"الهدف واضح: موسم هادئ بعيدًا عن صراع الهبوط، وبناء فريق يليق بجمهور سخنين"، تقول الإدارة. البداية بعد أسبوعين في نتانيا.',
    },
    he: {
      title: 'דרך חדשה: אבוקסיס מוביל את הפרויקט, דוחי יו"ר ההנהלה',
      summary:
        'אחרי עונה קשה שהסתיימה במקום ה-11, המועדון נכנס ל-2026/27 עם צוות יציב, הנהלה חדשה ושמונה חתימות.',
      body: 'בני סכנין נכנסת לעונת 2026/27 עם פרויקט מוגדר: יוסי אבוקסיס, שנכנס לתפקיד בפברואר בקדנציה שנייה במועדון, מוביל את הקבוצה עם חוזה עד סוף העונה, וחאלד דוחי נכנס לתפקיד יו"ר ההנהלה במסגרת רענון קיצי מקיף.\n\nהקבוצה סיימה את העונה שעברה במקום ה-11 אחרי פלייאוף תחתון ארוך, וההנהלה בחרה לסגור את תיק ההעברות מוקדם: שמונה שחקנים חדשים הצטרפו הקיץ, בהם שחקנים בינלאומיים בעמדות השוער, ההגנה והקישור.\n\n"היעד ברור: עונה שקטה הרחק ממאבקי הירידה, וקבוצה שראויה לקהל של סכנין", אומרים במועדון. מתחילים בעוד שבועיים בנתניה.',
    },
    en: {
      title: 'A new path: Abukasis leads the project, Doukhi takes the chair',
      summary:
        'After a difficult season that ended 11th, the club enters 2026/27 with a settled staff, new leadership and eight signings.',
      body: 'Bnei Sakhnin go into 2026/27 with a clearly defined project: Yossi Abukasis — appointed in February for his second spell at the club — leads the team on a contract through the end of the season, while Khaled Doukhi takes over as chairman in a sweeping summer reorganisation.\n\nLast season ended in 11th place after a long relegation round, and the board chose to settle its transfer business early: eight new players arrived this summer, among them internationals in goal, defence and midfield.\n\n"The goal is clear: a calm season far from the relegation fight, and a team worthy of Sakhnin\'s support," the club says. It starts in two weeks in Netanya.',
    },
  },
  {
    // Real transfer window per Transfermarkt; Karadi loan 21 Jul per walla.
    //   https://www.transfermarkt.us/ihud-bnei-sachnin/transfers/verein/4769/saison_id/2026
    slug: 'summer-signings-2026',
    category: 'news',
    featured: false,
    daysAgo: 12,
    ar: {
      title: 'سوق صيفية نشطة: ثمانية وجوه جديدة في الدوحة',
      summary:
        'من بالباراو في حراسة المرمى إلى حلف في الهجوم — هكذا أعاد النادي بناء تشكيلته لموسم 2026/27.',
      body: 'أنهى بني سخنين واحدة من أنشط فترات الانتقالات في السنوات الأخيرة، بثمانية تعاقدات غطّت كل خطوط الملعب.\n\nفي الحراسة وصل الروماني راؤول بالباراو من بترولول بلويشتي، وفي الدفاع انضم الدولي الغوادلوبي ديميتري كافاري، وعاد إياد أبو عبيد إلى النادي، فيما وصل سانا غوميس من هبوعيل حيفا وعميت كرادي على سبيل الإعارة من مكابي تل أبيب.\n\nوفي الوسط تعاقد النادي مع الدولي الليتواني موديستاس فوروبيوفاس والأنغولي كارليتوس ونيف ليفنات، وفي الهجوم وصل لؤي حلف من مكابي نتانيا. وفي الاتجاه المعاكس، انتقل ألون أزوغي إلى مكابي نتانيا في الصفقة الوحيدة التي درّت مقابلًا ماديًا.',
    },
    he: {
      title: 'קיץ פעיל בדוחא: שמונה פנים חדשות',
      summary: 'מבלבראו בשער ועד חלף בהתקפה — כך נבנה הסגל מחדש לקראת 2026/27.',
      body: 'בני סכנין השלימה את אחד מחלונות ההעברות הפעילים שלה בשנים האחרונות: שמונה חתימות שכיסו את כל חלקי המגרש.\n\nבשער הגיע הרומני ראול בלבראו מפטרולול פלואשט; בהגנה הצטרפו הבינלאומי הגוואדלופי דימיטרי קבארה ואיאד אבו עביד שחזר למועדון, לצד סאנא גומס מהפועל חיפה ועמית קרדי בהשאלה ממכבי תל אביב.\n\nבקישור נחתמו הבינלאומי הליטאי מודסטס וורוביובס, האנגולי קרליטוס וניב ליבנת, ובהתקפה הגיע לואי חלף ממכבי נתניה. בכיוון השני עבר אלון אזוגי למכבי נתניה — העסקה היחידה שהניבה תמורה כספית.',
    },
    en: {
      title: 'A busy summer at the Doha: eight new faces',
      summary:
        'From Bălbărău in goal to Helf up front — how the squad was rebuilt for 2026/27.',
      body: "Bnei Sakhnin have wrapped up one of their busiest transfer windows in years, with eight signings covering every part of the pitch.\n\nIn goal, Romanian Raul Bălbărău arrived from Petrolul Ploiești; in defence, Guadeloupe international Dimitri Cavaré signed and Eyad Abu Abaid returned to the club, joined by Saná Gomes from Hapoel Haifa and Amit Karadi on loan from Maccabi Tel Aviv.\n\nIn midfield the club signed Lithuania international Modestas Vorobjovas, Angolan Carlitos and Niv Livnat, while Loai Helf arrived from Maccabi Netanya to bolster the attack. Going the other way, Alon Azugi joined Maccabi Netanya in the window's only fee-paying deal.",
    },
  },
  {
    // Real result from the July training camp in Hungary.
    //   https://sports.walla.co.il/item/3855273
    slug: 'hungary-camp-five-nil-gyirmot',
    category: 'match-reports',
    featured: false,
    daysAgo: 18,
    ar: {
      title: 'خماسية في المعسكر: سخنين يكتسح جيرموت المجري 5-0',
      summary: 'ثنائية لكل من خوري وسلمان في أبرز أيام المعسكر التحضيري في هنغاريا.',
      body: 'قدّم بني سخنين أفضل عروضه التحضيرية حتى الآن، بفوز عريض 5-0 على جيرموت جيور من الدرجة المجرية الثانية ضمن معسكره التدريبي في هنغاريا.\n\nوسجّل باسل خوري ثنائية، وأضاف أحمد سلمان ثنائية أخرى، فيما جاء الهدف الخامس عبر ماتيو كوجيو. وظهر الانسجام واضحًا بين الوافدين الجدد وقلب التشكيلة من الموسم الماضي.\n\nويختتم الفريق معسكره قبل العودة إلى البلاد وخوض مباريات كأس التوتو، ثم انطلاق الدوري في 22 آب.',
    },
    he: {
      title: "חמישייה במחנה האימונים: סכנין הביסה את ג'ירמוט ההונגרית 0:5",
      summary: 'צמד לחורי וצמד לסלמן בשיא המחנה בהונגריה.',
      body: "בני סכנין רשמה את ההופעה הטובה ביותר שלה בהכנות עד כה: ניצחון 0:5 על ג'ירמוט גיור מהליגה השנייה בהונגריה, במסגרת מחנה האימונים.\n\nבסיל חורי כבש צמד, אחמד סלמן הוסיף צמד משלו, ואת החמישי השלים מתאו קוג'יו. החיבור בין הרכש החדש לגרעין מהעונה שעברה נראה מצוין.\n\nהקבוצה מסכמת את המחנה לפני החזרה ארצה, משחקי גביע הטוטו — ופתיחת הליגה ב-22 באוגוסט.",
    },
    en: {
      title: 'Five in Hungary: Sakhnin thrash Gyirmót 5–0 in camp',
      summary: 'Braces for Khuri and Salman on the best day of the pre-season camp.',
      body: "Bnei Sakhnin produced their best pre-season performance yet, beating Hungarian second-division side Gyirmót Győr 5–0 at their training camp in Hungary.\n\nBaseel Khuri struck twice, Ahmad Salman added a brace of his own, and Matteo Coggio completed the scoring. The connection between the summer arrivals and last season's core looked sharp throughout.\n\nThe squad closes out the camp before returning home for the Toto Cup group games — and the league opener on 22 August.",
    },
  },
  {
    // Arabic only — on purpose. Youth promotions are real (Transfermarkt: Zbedat and
    // Gnameh promoted from the U19 this summer); Arabic-first publishing is how the
    // club's media actually works, and this is the article that proves the fallback.
    slug: 'youth-promotions-zbedat-gnameh',
    category: 'club',
    featured: false,
    daysAgo: 9,
    ar: {
      title: 'من الأكاديمية إلى الفريق الأول: زبيدات وغنامة ضمن التشكيلة',
      summary: 'مدافعان من جيل 2007 يصعدان رسميًا من فريق الشباب إلى تشكيلة أبوكسيس.',
      body: 'أعلن النادي عن ضم المدافعَين أكرم زبيدات وعلي غنامة رسميًا إلى التشكيلة الأولى، بعد موسم مميز مع فريق الشباب.\n\nويرتدي زبيدات (18 عامًا) القميص رقم 44، فيما ينتظر غنامة (19 عامًا)، القادم بطول 1.90 متر، فرصته الأولى في الدوري الممتاز. وشارك اللاعبان في المعسكر التحضيري في هنغاريا ونالا إشادة الجهاز الفني.\n\nوتؤكد الخطوة نهج النادي في فتح الطريق أمام أبناء الأكاديمية نحو الفريق الأول — الطريق نفسه الذي سلكه من قبل عدد من نجوم سخنين.',
    },
  },
];

async function main(): Promise<void> {
  console.log('Seeding content…');

  const retired = await prisma.article.deleteMany({ where: { slug: { in: RETIRED_SLUGS } } });
  if (retired.count > 0) console.log(`  removed ${retired.count} placeholder article(s)`);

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

  await seedVideos(prisma);

  console.log('Done.');
}

main()
  .catch((e: unknown) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => void prisma.$disconnect());
