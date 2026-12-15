/// The club website's About page, word for word, in Arabic, Hebrew and English.
///
/// Every sentence here is copied verbatim from the website's own source — by script, not
/// retyped — and is what https://sakhninfc.com/ara/about, /heb/about and /eng/about serve:
///
/// * `src/app/[lng]/(site)/about/page.tsx`: its `copy`, `milestones` and `historyCopy`
///   objects, and the documents section's words, which it writes inline;
/// * `src/app/i18n/locales/app.json`: the `about*` keys and `contacts` it reads through
///   `t()`.
///
/// The website's own small inconsistencies are kept: the Arabic eyebrow spells the club
/// «اتحاد ابناء سخنين» and the intro «اتحاد أبناء سخنين». This is the club's page shown in
/// the app, not a second edition of it.
///
/// The website is where these words are written. They change there first and are copied
/// here after, the same way: a sentence corrected only here leaves the app and the website
/// telling the club's story two ways. Page content, held as the page holds it, so it is not
/// in the ARB files — those are the app's interface, and its translators' work.
///
/// Left out, as the website's own furniture rather than the page: the breadcrumb, the jump
/// link and the bar of section anchors (`copy.title`, `home`, `jump`), the timeline's swipe
/// hint (`historyCopy.hint`), and the decorative words set over the pictures.
library;

import 'dart:ui' show Locale;

import 'package:flutter/foundation.dart' show immutable;

/// The page in the language of [locale]: Arabic, Hebrew or English as the website has it,
/// and Arabic for any other language, as the app itself falls back.
AboutContent aboutContentFor(Locale locale) => switch (locale.languageCode) {
  'he' => aboutHeb,
  'en' => aboutEng,
  _ => aboutAra,
};

/// The club website, whose pages the About page links to.
const aboutWebsiteHost = 'sakhninfc.com';

/// The club's team at the Israel Football Association, whose page for each season the
/// timeline cites.
const aboutFaTeamId = 4823;

/// The About page in one language.
@immutable
class AboutContent {
  const AboutContent({
    required this.lng,
    required this.copy,
    required this.history,
    required this.milestones,
    required this.documents,
    required this.t,
  });

  /// The website's name for the language, the first part of its paths: `ara`, `heb` or
  /// `eng`.
  final String lng;

  /// The page's own words: `copy[lng]` in page.tsx.
  final AboutCopy copy;

  /// The timeline's words: `historyCopy[lng]`.
  final AboutHistoryCopy history;

  /// The six seasons, oldest first: page.tsx's `milestones`, each with this language's
  /// heading and sentence.
  final List<AboutMilestone> milestones;

  /// The documents section, whose words page.tsx writes inline.
  final AboutDocumentsCopy documents;

  /// The words the page reads from the website's dictionary, `app.json`, through `t()` —
  /// under their keys there.
  final AboutDictionary t;

  /// The website's contact page in this language. It is a form, and the app has no screen
  /// for one, so the page's two ways to get in touch lead there.
  Uri get contactsPage => Uri.https(aboutWebsiteHost, '/$lng/contacts');
}

/// `copy[lng]`: the words page.tsx keeps for itself.
@immutable
class AboutCopy {
  const AboutCopy({
    required this.club,
    required this.line1,
    required this.line2,
    required this.fans,
    required this.story,
    required this.identity,
    required this.team,
    required this.future,
    required this.together,
    required this.fixtures,
    required this.join,
  });

  /// The club's name, over the opening headline and the closing call, and after the
  /// values' number.
  final String club;

  /// The opening headline's first line.
  final String line1;

  /// Its second line, which the website sets apart in the club's red.
  final String line2;

  /// The opening photograph's description, which is also its caption.
  final String fans;

  /// The story's name, after its number.
  final String story;

  /// The story's heading.
  final String identity;

  /// The story's link to the squad.
  final String team;

  /// The academy's heading.
  final String future;

  /// The community's heading.
  final String together;

  /// The stadium's link to the club's matches.
  final String fixtures;

  /// The closing call's heading.
  final String join;
}

/// `historyCopy[lng]`: the timeline's words.
@immutable
class AboutHistoryCopy {
  const AboutHistoryCopy({
    required this.label,
    required this.title,
    required this.intro,
    required this.season,
    required this.source,
  });

  /// The timeline's name, after the years it covers.
  final String label;

  /// The timeline's heading.
  final String title;

  /// The sentence under it.
  final String intro;

  /// The word before each season: «موسم» 2020/21.
  final String season;

  /// Each season's link to its record at the Football Association.
  final String source;
}

/// One season of the timeline: an entry of page.tsx's `milestones`, in one language.
@immutable
class AboutMilestone {
  const AboutMilestone({
    required this.year,
    required this.season,
    required this.source,
    required this.title,
    required this.text,
  });

  /// The year the season ended in, which the website badges it with.
  final int year;

  /// The season itself, as the league writes it: `2020/21`.
  final String season;

  /// The Football Association's number for the season: `season_id` in [record].
  final int source;

  /// What the season was, in a few words.
  final String title;

  /// What happened in it.
  final String text;

  /// The season's page at the Israel Football Association, which the website cites as its
  /// record — the English page, in every language, as the website links it.
  Uri get record => Uri.parse(
    'https://www.football.org.il/en/team-details/'
    '?season_id=$source&team_id=$aboutFaTeamId',
  );
}

/// The documents section: the club's financial report and its account of its activity,
/// as PDFs on the website.
@immutable
class AboutDocumentsCopy {
  const AboutDocumentsCopy({
    required this.label,
    required this.title,
    required this.intro,
    required this.financialReport,
    required this.activity,
    required this.open,
  });

  /// The section's name, after its number.
  final String label;

  /// The section's heading.
  final String title;

  /// The sentence under it.
  final String intro;

  /// The financial report's title.
  final String financialReport;

  /// The activity overview's title.
  final String activity;

  /// The note under each document: what opening it does.
  final String open;

  /// The documents themselves, the same file in every language.
  static final financialReportUrl = Uri.parse(
    'https://sakhninfc.com/assets/doc/financial/financial_report_data_2025.pdf',
  );
  static final activityUrl = Uri.parse(
    'https://sakhninfc.com/assets/doc/financial/description_of_the_activity.pdf',
  );
}

/// The page's words from the website's dictionary, `src/app/i18n/locales/app.json`, each
/// under its key there.
@immutable
class AboutDictionary {
  const AboutDictionary({
    required this.aboutSubtitle,
    required this.aboutHistoryBody,
    required this.aboutMissionTitle,
    required this.aboutMissionBody,
    required this.aboutVisionTitle,
    required this.aboutVisionBody,
    required this.aboutValuesTitle,
    required this.aboutValuePrideTitle,
    required this.aboutValuePrideBody,
    required this.aboutValueUnityTitle,
    required this.aboutValueUnityBody,
    required this.aboutValueRespectTitle,
    required this.aboutValueRespectBody,
    required this.aboutValueExcellenceTitle,
    required this.aboutValueExcellenceBody,
    required this.aboutAcademyTitle,
    required this.aboutAcademyBody,
    required this.aboutCommunityTitle,
    required this.aboutCommunityBody,
    required this.aboutStadiumTitle,
    required this.aboutStadiumBody,
    required this.aboutCtaBody,
    required this.contacts,
  });

  final String aboutSubtitle;
  final String aboutHistoryBody;
  final String aboutMissionTitle;
  final String aboutMissionBody;
  final String aboutVisionTitle;
  final String aboutVisionBody;
  final String aboutValuesTitle;
  final String aboutValuePrideTitle;
  final String aboutValuePrideBody;
  final String aboutValueUnityTitle;
  final String aboutValueUnityBody;
  final String aboutValueRespectTitle;
  final String aboutValueRespectBody;
  final String aboutValueExcellenceTitle;
  final String aboutValueExcellenceBody;
  final String aboutAcademyTitle;
  final String aboutAcademyBody;
  final String aboutCommunityTitle;
  final String aboutCommunityBody;
  final String aboutStadiumTitle;
  final String aboutStadiumBody;
  final String aboutCtaBody;
  final String contacts;
}

/// The page in Arabic: https://sakhninfc.com/ara/about.
const aboutAra = AboutContent(
  lng: 'ara',
  copy: AboutCopy(
    club: 'اتحاد ابناء سخنين',
    line1: 'مدينةٌ خلف الفريق.',
    line2: 'وفريقٌ في قلب المدينة.',
    fans: 'صوت المدرّجات. روح سخنين.',
    story: 'حكايتنا',
    identity: 'هوية تجمعنا',
    team: 'تعرّف على الفريق',
    future: 'الجيل القادم',
    together: 'من الملعب إلى المجتمع',
    fixtures: 'مبارياتنا',
    join: 'مكانك بيننا',
  ),
  history: AboutHistoryCopy(
    label: 'محطات النادي',
    title: 'ستة أعوام من مشوارنا',
    intro:
        'من موسم 2020/21 إلى 2025/26 — أبرز محطات الفريق الأول، عامًا بعد عام.',
    season: 'موسم',
    source: 'سجل الموسم',
  ),
  milestones: [
    AboutMilestone(
      year: 2021,
      season: '2020/21',
      source: 22,
      title: 'البقاء في الدرجة العليا',
      text: 'إنهاء الموسم في المركز 12 وضمان الاستمرار في الدوري.',
    ),
    AboutMilestone(
      year: 2022,
      season: '2021/22',
      source: 23,
      title: 'بين الستة الأوائل',
      text: 'التأهل إلى البلاي أوف العلوي والمنافسة مع فرق القمة.',
    ),
    AboutMilestone(
      year: 2023,
      season: '2022/23',
      source: 24,
      title: 'استمرار في الدرجة العليا',
      text: 'إنهاء الموسم في المركز التاسع برصيد 37 نقطة.',
    ),
    AboutMilestone(
      year: 2024,
      season: '2023/24',
      source: 25,
      title: 'العودة للبلاي أوف العلوي',
      text: 'حجز مكان بين أفضل ستة فرق في الدوري.',
    ),
    AboutMilestone(
      year: 2025,
      season: '2024/25',
      source: 26,
      title: 'ضمان البقاء',
      text: 'إنهاء الموسم في المركز العاشر برصيد 36 نقطة.',
    ),
    AboutMilestone(
      year: 2026,
      season: '2025/26',
      source: 27,
      title: 'مواصلة المشوار',
      text: 'إنهاء الموسم في المركز 11 برصيد 34 نقطة والبقاء في الدرجة العليا.',
    ),
  ],
  documents: AboutDocumentsCopy(
    label: 'الشفافية',
    title: 'وثائق النادي',
    intro: 'اطّلع على التقارير المالية ووصف نشاط النادي.',
    financialReport: 'التقرير المالي — 2025',
    activity: 'وصف نشاط النادي',
    open: 'عرض ملف PDF',
  ),
  t: AboutDictionary(
    aboutSubtitle:
        'اتحاد أبناء سخنين — نادي كرة قدم يجمع بين الرياضة والهوية والانتماء.',
    aboutHistoryBody:
        'نشأ النادي من جذور محلية وواصل نموّه ليكون ممثل سخنين والجليل في المنافسات الوطنية؛ عبر سنوات بنينا قاعدة جماهيرية واسعة وبرامج تطوير للفئات العمرية.',
    aboutMissionTitle: 'رسالتنا',
    aboutMissionBody:
        'نُمكّن جيلنا والمجتمع من خلال كرة القدم الاحترافية، ونزرع قيم الاحترام والانضباط والروح الرياضية، ونعطي منصة للمواهب المحلية.',
    aboutVisionTitle: 'رؤيتنا',
    aboutVisionBody:
        'أن نكون ناديًا تنافسيًا ومستدامًا يفتخر به أهل سخنين والجليل، وأن يكون قدوة للتعايش والإلهام داخل وخارج الملعب.',
    aboutValuesTitle: 'قيمنا',
    aboutValuePrideTitle: 'الفخر',
    aboutValuePrideBody: 'نحمل اسم سخنين أينما لعبنا ونعكس ثقافتها وهويتها.',
    aboutValueUnityTitle: 'الوحدة',
    aboutValueUnityBody: 'نؤمن بأن قوة الفريق تبدأ من تماسك المدينة والجماهير.',
    aboutValueRespectTitle: 'الاحترام',
    aboutValueRespectBody:
        'نحترم الخصم، الحكم، والجمهور، قبل وبعد صفارة النهاية.',
    aboutValueExcellenceTitle: 'التميّز',
    aboutValueExcellenceBody:
        'نسعى للتحسّن المستمر في الأكاديمية، الفريق الأول، والإدارة.',
    aboutAcademyTitle: 'الأكاديمية',
    aboutAcademyBody:
        'ندير منظومة فئات سنية منظّمة تُخرّج لاعبين محترفين ملتزمين أكاديميًا وبدنيًا، مع طواقم فنية وتعليمية معتمدة.',
    aboutCommunityTitle: 'المجتمع',
    aboutCommunityBody:
        'النادي بيت لكل المشجعين؛ ننظّم مبادرات تربوية وخيرية، ونفتح أبوابنا للمدارس والمؤسسات.',
    aboutStadiumTitle: 'الملعب',
    aboutStadiumBody:
        'ملعبنا في سخنين هو مساحتنا المشتركة للاحتفال، نلتقي فيه أسبوعيًا لنصنع الذكريات ونحمي روح المنافسة.',
    aboutCtaBody: 'للاستفسارات، الرعايات، أو الشراكات المجتمعية—يسعدنا سماعكم.',
    contacts: 'اتصل بنا',
  ),
);

/// The page in Hebrew: https://sakhninfc.com/heb/about.
const aboutHeb = AboutContent(
  lng: 'heb',
  copy: AboutCopy(
    club: 'בני סכנין',
    line1: 'עיר מאחורי הקבוצה.',
    line2: 'קבוצה בלב העיר.',
    fans: 'קול היציעים. הרוח של סכנין.',
    story: 'הסיפור שלנו',
    identity: 'זהות שמחברת',
    team: 'הכירו את הסגל',
    future: 'הדור הבא',
    together: 'מהמגרש אל הקהילה',
    fixtures: 'המשחקים שלנו',
    join: 'המקום שלכם איתנו',
  ),
  history: AboutHistoryCopy(
    label: 'תחנות המועדון',
    title: 'שש שנים בדרך שלנו',
    intro:
        'מעונת 2020/21 עד 2025/26 — התחנות הבולטות של הקבוצה הבוגרת, שנה אחר שנה.',
    season: 'עונה',
    source: 'נתוני העונה',
  ),
  milestones: [
    AboutMilestone(
      year: 2021,
      season: '2020/21',
      source: 22,
      title: 'נשארים בליגת העל',
      text: 'סיום העונה במקום ה־12 והבטחת ההישארות בליגה.',
    ),
    AboutMilestone(
      year: 2022,
      season: '2021/22',
      source: 23,
      title: 'בין שש הראשונות',
      text: 'העפלה לפלייאוף העליון והתמודדות מול קבוצות הצמרת.',
    ),
    AboutMilestone(
      year: 2023,
      season: '2022/23',
      source: 24,
      title: 'ממשיכים בליגת העל',
      text: 'סיום העונה במקום התשיעי עם 37 נקודות.',
    ),
    AboutMilestone(
      year: 2024,
      season: '2023/24',
      source: 25,
      title: 'חזרה לפלייאוף העליון',
      text: 'הבטחת מקום בין שש הקבוצות המובילות בליגה.',
    ),
    AboutMilestone(
      year: 2025,
      season: '2024/25',
      source: 26,
      title: 'הבטחת ההישארות',
      text: 'סיום העונה במקום העשירי עם 36 נקודות.',
    ),
    AboutMilestone(
      year: 2026,
      season: '2025/26',
      source: 27,
      title: 'ממשיכים בדרך',
      text: 'סיום העונה במקום ה־11 עם 34 נקודות והישארות בליגת העל.',
    ),
  ],
  documents: AboutDocumentsCopy(
    label: 'שקיפות',
    title: 'מסמכי המועדון',
    intro: 'לעיון בדוחות הכספיים ובתיאור פעילות המועדון.',
    financialReport: 'דוח כספי — 2025',
    activity: 'תיאור פעילות המועדון',
    open: 'פתיחת מסמך PDF',
  ),
  t: AboutDictionary(
    aboutSubtitle: 'בני סכנין — המקום שבו כדורגל, זהות וקהילה נפגשים.',
    aboutHistoryBody:
        'המועדון צמח מהקהילה המקומית והפך לנציג סכנין והגליל בתחרויות הלאומיות, עם קהל נאמן ותוכניות נוער מסודרות.',
    aboutMissionTitle: 'המשימה שלנו',
    aboutMissionBody:
        'להעצים את הקהילה דרך כדורגל מקצועי, לטפח כבוד, משמעת וספורטיביות, ולתת במה לכישרונות מקומיים.',
    aboutVisionTitle: 'החזון שלנו',
    aboutVisionBody:
        'להיות מועדון תחרותי ובר-קיימא שהעיר סכנין והגליל גאים בו, ודוגמה לדו-קיום ולהשראה על המגרש ומחוצה לו.',
    aboutValuesTitle: 'הערכים שלנו',
    aboutValuePrideTitle: 'גאווה',
    aboutValuePrideBody:
        'אנחנו נושאים את שמה של סכנין בכל מקום ומייצגים את תרבותה וזהותה.',
    aboutValueUnityTitle: 'אחדות',
    aboutValueUnityBody: 'הכוח של הקבוצה מתחיל בלכידות של העיר והאוהדים.',
    aboutValueRespectTitle: 'כבוד',
    aboutValueRespectBody:
        'אנחנו מכבדים את היריב, את השופטים ואת הקהל — לפני ואחרי שריקת הסיום.',
    aboutValueExcellenceTitle: 'מצוינות',
    aboutValueExcellenceBody:
        'שאיפה מתמדת להשתפר באקדמיה, בקבוצה הבוגרת ובניהול.',
    aboutAcademyTitle: 'אקדמיה',
    aboutAcademyBody:
        'מערכת נוער מסודרת שמכשירה שחקנים מקצוענים עם משמעת לימודית וגופנית, בהובלת צוותים מוסמכים.',
    aboutCommunityTitle: 'קהילה',
    aboutCommunityBody:
        'המועדון הוא בית לכל האוהדים; אנו מקיימים יוזמות חינוכיות וחברתיות ומארחים בתי ספר ומוסדות.',
    aboutStadiumTitle: 'אצטדיון',
    aboutStadiumBody:
        'המגרש הביתי שלנו בסכנין הוא המרחב המשותף לחגוג, להיפגש מדי שבוע וליצור זיכרונות — תוך שמירה על רוח התחרות.',
    aboutCtaBody: 'לפניות, חסויות או שיתופי פעולה קהילתיים — נשמח לשמוע מכם.',
    contacts: 'צור קשר',
  ),
);

/// The page in English: https://sakhninfc.com/eng/about.
const aboutEng = AboutContent(
  lng: 'eng',
  copy: AboutCopy(
    club: 'Bnei Sakhnin FC',
    line1: 'A city behind the team.',
    line2: 'A team at its heart.',
    fans: 'The voice of the stands. The spirit of Sakhnin.',
    story: 'Our story',
    identity: 'An identity we share',
    team: 'Meet the squad',
    future: 'The next generation',
    together: 'From the pitch to the community',
    fixtures: 'Our matches',
    join: 'You belong here',
  ),
  history: AboutHistoryCopy(
    label: 'Club milestones',
    title: 'Six years of our journey',
    intro: 'From 2020/21 to 2025/26 — first-team milestones, year by year.',
    season: 'Season',
    source: 'Season record',
  ),
  milestones: [
    AboutMilestone(
      year: 2021,
      season: '2020/21',
      source: 22,
      title: 'Premier League survival',
      text: 'Finished 12th and secured another season in the top division.',
    ),
    AboutMilestone(
      year: 2022,
      season: '2021/22',
      source: 23,
      title: 'Among the top six',
      text:
          'Qualified for the championship playoffs alongside the leading clubs.',
    ),
    AboutMilestone(
      year: 2023,
      season: '2022/23',
      source: 24,
      title: 'Another top-flight season',
      text: 'Finished ninth with 37 points.',
    ),
    AboutMilestone(
      year: 2024,
      season: '2023/24',
      source: 25,
      title: 'Back in the top six',
      text: 'Earned a place in the championship playoffs.',
    ),
    AboutMilestone(
      year: 2025,
      season: '2024/25',
      source: 26,
      title: 'Top-flight status secured',
      text: 'Finished tenth with 36 points.',
    ),
    AboutMilestone(
      year: 2026,
      season: '2025/26',
      source: 27,
      title: 'The journey continues',
      text: 'Finished 11th with 34 points and retained Premier League status.',
    ),
  ],
  documents: AboutDocumentsCopy(
    label: 'TRANSPARENCY',
    title: 'Club documents',
    intro: 'View the club’s financial reports and activity overview.',
    financialReport: 'Financial report — 2025',
    activity: 'Club activity overview',
    open: 'Open PDF document',
  ),
  t: AboutDictionary(
    aboutSubtitle:
        'Bnei Sakhnin FC — where football, identity, and community meet.',
    aboutHistoryBody:
        'Rooted in the local community, the club grew to represent Sakhnin and the Galilee in national competitions, building a loyal fan base and structured youth programs.',
    aboutMissionTitle: 'Our Mission',
    aboutMissionBody:
        'Empower our community through professional football, instilling respect, discipline, and sportsmanship while providing a platform for local talent.',
    aboutVisionTitle: 'Our Vision',
    aboutVisionBody:
        'Be a competitive, sustainable club that Sakhnin and the Galilee are proud of, and a model of coexistence and inspiration on and off the pitch.',
    aboutValuesTitle: 'Our Values',
    aboutValuePrideTitle: 'Pride',
    aboutValuePrideBody:
        'We carry Sakhnin’s name wherever we play and reflect its culture and identity.',
    aboutValueUnityTitle: 'Unity',
    aboutValueUnityBody:
        'Team strength begins with a cohesive city and supporters.',
    aboutValueRespectTitle: 'Respect',
    aboutValueRespectBody:
        'We respect opponents, referees, and fans—before and after the final whistle.',
    aboutValueExcellenceTitle: 'Excellence',
    aboutValueExcellenceBody:
        'We pursue continuous improvement across the academy, first team, and management.',
    aboutAcademyTitle: 'Academy',
    aboutAcademyBody:
        'We operate a structured youth system that graduates professionals with academic and physical discipline, led by certified technical and educational staff.',
    aboutCommunityTitle: 'Community',
    aboutCommunityBody:
        'The club is home to all supporters. We run educational and charitable initiatives and welcome schools and institutions.',
    aboutStadiumTitle: 'Stadium',
    aboutStadiumBody:
        'Our home ground in Sakhnin is our shared space to celebrate, meet weekly, build memories, and honor the spirit of competition.',
    aboutCtaBody:
        'For inquiries, sponsorships, or community partnerships, we’d love to hear from you.',
    contacts: 'Contact Us',
  ),
);
