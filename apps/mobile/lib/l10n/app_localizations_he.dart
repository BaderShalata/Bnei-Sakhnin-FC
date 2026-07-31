// ignore: unused_import
import 'package:intl/intl.dart' as intl;
import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Hebrew (`he`).
class AppLocalizationsHe extends AppLocalizations {
  AppLocalizationsHe([String locale = 'he']) : super(locale);

  @override
  String get appTitle => 'בני סכנין';

  @override
  String get designSystemTitle => 'מערכת העיצוב';

  @override
  String get sectionColour => 'צבעים';

  @override
  String get sectionTypography => 'טיפוגרפיה';

  @override
  String get sectionSpacing => 'מרווחים';

  @override
  String get sectionRadius => 'עיגול פינות';

  @override
  String get sectionMotion => 'תנועה';

  @override
  String get sectionTouchTargets => 'אזורי מגע';

  @override
  String get sectionStates => 'מצבים';

  @override
  String get stateLoading => 'טוען';

  @override
  String get stateEmpty => 'אין תוכן';

  @override
  String get stateError => 'אירעה שגיאה';

  @override
  String get stateOffline => 'אין חיבור';

  @override
  String get actionRetry => 'נסה שוב';

  @override
  String get themeLight => 'בהיר';

  @override
  String get themeDark => 'כהה';

  @override
  String get languageLabel => 'שפה';

  @override
  String get touchTargetNote => 'מינימום 48×48';

  @override
  String get signInSubtitle => 'התחברו כדי לעקוב אחרי המועדון';

  @override
  String get fieldEmail => 'דוא״ל';

  @override
  String get fieldPassword => 'סיסמה';

  @override
  String get fieldDisplayName => 'שם תצוגה';

  @override
  String get actionSignIn => 'התחברות';

  @override
  String get actionSignOut => 'התנתקות';

  @override
  String get actionCreateAccount => 'יצירת חשבון';

  @override
  String get actionBackToSignIn => 'חזרה להתחברות';

  @override
  String get showPassword => 'הצג סיסמה';

  @override
  String get hidePassword => 'הסתר סיסמה';

  @override
  String get errorEmailInvalid => 'יש להזין כתובת דוא״ל תקינה';

  @override
  String get errorPasswordRequired => 'יש להזין סיסמה';

  @override
  String get errorPasswordTooShort => 'הסיסמה חייבת להכיל לפחות 12 תווים';

  @override
  String get passwordHint =>
      'לפחות 12 תווים. משפט שקל לזכור עדיף על סיסמה קצרה ומורכבת.';

  @override
  String get checkYourEmailTitle => 'בדקו את הדוא״ל';

  @override
  String checkYourEmailBody(String email) {
    return 'שלחנו קישור אימות אל $email. פתחו אותו כדי להפעיל את החשבון.';
  }

  @override
  String get homeSignedInTitle => 'מחוברים';

  @override
  String get homeSignedInBody => 'החשבון מחובר לשרת. אזורים נוספים יתווספו.';

  @override
  String get homeAccountId => 'מזהה חשבון';

  @override
  String get newsTab => 'חדשות';

  @override
  String get newsEmpty => 'אין חדשות עדיין';

  @override
  String get notAvailableInYourLanguage => 'לא זמין בשפה שלך';

  @override
  String get coachingStaff => 'הצוות המקצועי';

  @override
  String get featured => 'מומלץ';

  @override
  String get today => 'היום';

  @override
  String get yesterday => 'אתמול';

  @override
  String daysAgo(int count) {
    return 'לפני $count ימים';
  }

  @override
  String get accountTab => 'החשבון';

  @override
  String get matchesTab => 'משחקים';

  @override
  String get matchesEmpty => 'אין משחקים';

  @override
  String get nextMatch => 'המשחק הבא';

  @override
  String get matchLive => 'שידור חי';

  @override
  String get kickOffNow => 'המשחק החל';

  @override
  String get sectionFixtures => 'משחקים קרובים';

  @override
  String get sectionResults => 'תוצאות';

  @override
  String get unitDays => 'ימים';

  @override
  String get unitHours => 'שעות';

  @override
  String get unitMinutes => 'דקות';

  @override
  String get unitSeconds => 'שניות';

  @override
  String get squadTab => 'הסגל';

  @override
  String get squadEmpty => 'אין נתוני סגל';

  @override
  String get positionGoalkeepers => 'שוערים';

  @override
  String get positionDefenders => 'מגנים';

  @override
  String get positionMidfielders => 'קשרים';

  @override
  String get positionForwards => 'חלוצים';

  @override
  String get statAppearances => 'הופעות';

  @override
  String get statGoals => 'שערים';

  @override
  String get statAssists => 'בישולים';

  @override
  String get factAge => 'גיל';

  @override
  String get factHeight => 'גובה';

  @override
  String get factNationality => 'לאום';

  @override
  String playerStatLine(int apps, int goals, int assists) {
    return '$apps הופעות · $goals שערים · $assists בישולים';
  }

  @override
  String get standingsTitle => 'טבלת הליגה';

  @override
  String get standingsEmpty => 'אין טבלה';

  @override
  String get tableTeam => 'קבוצה';

  @override
  String get tablePlayed => 'מש\'';

  @override
  String get tableWon => 'נצ\'';

  @override
  String get tableDrawn => 'תיקו';

  @override
  String get tableLost => 'הפ\'';

  @override
  String get tableGoalDifference => 'הפרש';

  @override
  String get tablePoints => 'נק\'';

  @override
  String get tableForm => '5 אחרונים';

  @override
  String get tabTimeline => 'אירועים';

  @override
  String get tabLineups => 'הרכבים';

  @override
  String get tabStats => 'סטטיסטיקה';

  @override
  String get timelineEmpty => 'אין אירועים';

  @override
  String get lineupStarting => 'הרכב פותח';

  @override
  String get lineupBench => 'ספסל';

  @override
  String get assistedBy => 'בישול';

  @override
  String get eventGoal => 'שער';

  @override
  String get eventOwnGoal => 'שער עצמי';

  @override
  String get eventPenalty => 'פנדל';

  @override
  String get eventYellowCard => 'כרטיס צהוב';

  @override
  String get eventRedCard => 'כרטיס אדום';

  @override
  String get eventSubstitution => 'חילוף';

  @override
  String get statPossession => 'החזקה %';

  @override
  String get statShots => 'בעיטות';

  @override
  String get statShotsOnTarget => 'למסגרת';

  @override
  String get statCorners => 'קרנות';

  @override
  String get statFouls => 'עבירות';

  @override
  String get statOffsides => 'נבדלים';

  @override
  String get notificationSettings => 'התראות';

  @override
  String get notifyAboutSection => 'עדכנו אותי על';

  @override
  String get notifyNews => 'חדשות';

  @override
  String get notifyMatches => 'משחקים';

  @override
  String get notifyGoals => 'שערים';

  @override
  String get notifyTickets => 'כרטיסים';

  @override
  String get notifyStore => 'חנות';

  @override
  String get notifyCommunity => 'קהילה';

  @override
  String get notifyFavouritePlayers => 'השחקנים שלי';

  @override
  String get marketingSection => 'דיוור שיווקי';

  @override
  String get marketingExplanation =>
      'נפרד מהתראות שירות. כיבוי לא ישפיע על אישורי כרטיסים או הזמנות.';

  @override
  String get notifyMarketing => 'מבצעים והנחות';

  @override
  String get quietHoursSection => 'שעות שקט';

  @override
  String get quietHoursNone => 'לא מוגדר';

  @override
  String quietHoursSet(String start, String end) {
    return 'מ־$start עד $end';
  }

  @override
  String get searchTitle => 'חיפוש';

  @override
  String get searchHint => 'חפשו חדשות ושחקנים';

  @override
  String get searchPrompt => 'הקלידו לפחות שני תווים';

  @override
  String searchNoResults(String term) {
    return 'אין תוצאות ל־\"$term\"';
  }

  @override
  String get searchClear => 'נקה';

  @override
  String get follow => 'עקוב';

  @override
  String get following => 'עוקב';

  @override
  String get followExplanation =>
      'נעדכן אותך כשהוא יבקיע, אם התראות \"השחקנים שלי\" מופעלות.';

  @override
  String get followedPlayers => 'השחקנים שלי';

  @override
  String get noFollowedPlayers => 'אינך עוקב אחרי שחקנים';

  @override
  String get errorGeneric => 'אירעה שגיאה. נסו שוב.';

  @override
  String get errorOffline => 'אין חיבור. בדקו את הרשת ונסו שוב.';

  @override
  String get errorNotFound => 'התוכן לא נמצא.';

  @override
  String get errorRateLimited => 'יותר מדי ניסיונות. המתינו רגע ונסו שוב.';

  @override
  String get errorForbidden => 'אין לכם הרשאה לפעולה זו.';

  @override
  String get errorSessionEnded => 'ההתחברות הסתיימה. יש להתחבר מחדש.';

  @override
  String get forgotPasswordLink => 'שכחת את הסיסמה?';

  @override
  String get forgotPasswordTitle => 'איפוס הסיסמה';

  @override
  String get forgotPasswordBody =>
      'נשלח לך קישור בדוא״ל. הוא תקף לשימוש אחד ולשעה אחת.';

  @override
  String get forgotPasswordAction => 'שליחת קישור';

  @override
  String get forgotPasswordSent =>
      'אם לכתובת הזו יש חשבון, הקישור בדרך. בדוק את הדוא״ל.';

  @override
  String get resetPasswordTitle => 'בחר סיסמה חדשה';

  @override
  String get resetPasswordBody => 'כל המכשירים ינותקו, כולל זה.';

  @override
  String get resetPasswordAction => 'שינוי הסיסמה';

  @override
  String get resetPasswordDone => 'הסיסמה שונתה. יש להתחבר מחדש.';

  @override
  String get resetPasswordTokenLabel => 'הקוד מהדוא״ל';

  @override
  String get newPasswordLabel => 'סיסמה חדשה';

  @override
  String get actionBuyTickets => 'קניית כרטיסים';

  @override
  String get matchVersus => 'נגד';

  @override
  String get pollMotm => 'מצטיין המשחק';

  @override
  String get pollGeneric => 'סקר';

  @override
  String get actionVote => 'הצביעו';

  @override
  String get pollThanks => 'תודה — הקול שלכם נרשם.';

  @override
  String get pollClosed => 'ההצבעה נסגרה.';
}
