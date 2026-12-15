// ignore_for_file: deprecated_member_use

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
  String get sectionImagery => 'תמונות המועדון';

  @override
  String get sectionWorld => 'זרקורים וטיפו';

  @override
  String get showcaseTurnCards => 'הפכו את הכרטיסים';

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
  String get actionContinueAsGuest => 'המשך כאורח';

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
  String get homeTab => 'בית';

  @override
  String get fixturesTab => 'משחקים';

  @override
  String get videosTab => 'BSTV';

  @override
  String get videosEmpty => 'אין סרטונים עדיין';

  @override
  String get aboutClubTitle => 'אודות המועדון';

  @override
  String get aboutLinkFailed => 'לא ניתן לפתוח את הקישור. נסו שוב.';

  @override
  String get videoPlay => 'הפעלה';

  @override
  String get videoPause => 'השהיה';

  @override
  String get videoReplay => 'הפעלה מחדש';

  @override
  String get videoSeek => 'מיקום בסרטון';

  @override
  String get videoLoading => 'הסרטון נטען';

  @override
  String get videoPlaybackError =>
      'לא ניתן להפעיל את הסרטון כרגע. בדקו את החיבור ונסו שוב.';

  @override
  String get videoUnavailable => 'הסרטון הזה אינו זמין לצפייה.';

  @override
  String videoHours(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count שעות',
      two: 'שעתיים',
      one: 'שעה אחת',
    );
    return '$_temp0';
  }

  @override
  String videoMinutes(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count דקות',
      two: 'שתי דקות',
      one: 'דקה אחת',
    );
    return '$_temp0';
  }

  @override
  String videoSeconds(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count שניות',
      two: 'שתי שניות',
      one: 'שנייה אחת',
    );
    return '$_temp0';
  }

  @override
  String videoDurationPair(String first, String second) {
    return '$first, $second';
  }

  @override
  String videoPositionOf(String elapsed, String total) {
    return '$elapsed מתוך $total';
  }

  @override
  String get moreTab => 'עוד';

  @override
  String get moreClose => 'סגירה';

  @override
  String get settingsTitle => 'הגדרות';

  @override
  String get settingsLanguageDevice => 'שפת המכשיר';

  @override
  String get settingsAppearance => 'מראה';

  @override
  String get settingsThemeSystem => 'לפי המכשיר';

  @override
  String get settingsNotificationsSignIn => 'התחברו כדי לבחור התראות';

  @override
  String get fanPageTitle => 'דף האוהדים';

  @override
  String get sakhninJuniorTitle => 'סכנין ג׳וניור';

  @override
  String get sakhninJuniorNotOpenYet => 'סכנין ג׳וניור עדיין לא נפתח';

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
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'לפני $count ימים',
      two: 'לפני יומיים',
      one: 'לפני יום',
    );
    return '$_temp0';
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
  String get matchFullTime => 'סיום המשחק';

  @override
  String get matchHalfTime => 'מחצית';

  @override
  String get matchPostponed => 'המשחק נדחה';

  @override
  String get matchCancelled => 'המשחק בוטל';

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
  String get unitPoints => 'נקודות';

  @override
  String countdownKickoffIn(String time) {
    return 'שריקת הפתיחה בעוד $time';
  }

  @override
  String countdownDays(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count ימים',
      two: 'יומיים',
      one: 'יום אחד',
    );
    return '$_temp0';
  }

  @override
  String countdownHours(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count שעות',
      two: 'שעתיים',
      one: 'שעה אחת',
    );
    return '$_temp0';
  }

  @override
  String countdownMinutes(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count דקות',
      one: 'דקה אחת',
    );
    return '$_temp0';
  }

  @override
  String get countdownUnderAMinute => 'פחות מדקה';

  @override
  String countdownPair(String first, String second) {
    return '$first, $second';
  }

  @override
  String get actionMatchDetails => 'פרטי המשחק';

  @override
  String matchLiveMinute(int minute) {
    return 'דקה $minute';
  }

  @override
  String scorelineSemantics(
    String home,
    int homeScore,
    String away,
    int awayScore,
  ) {
    return '$home $homeScore, $away $awayScore';
  }

  @override
  String get resultWin => 'ניצחון';

  @override
  String get resultDraw => 'תיקו';

  @override
  String get resultLoss => 'הפסד';

  @override
  String standingsRowSemantics(
    int position,
    String team,
    int points,
    int played,
    int won,
    int drawn,
    int lost,
    String difference,
  ) {
    return '$position. $team. נקודות: $points. משחקים $played, ניצחונות $won, תיקו $drawn, הפסדים $lost, הפרש שערים $difference.';
  }

  @override
  String get squadTab => 'הקבוצה';

  @override
  String get squadEmpty => 'אין נתוני סגל';

  @override
  String get positionGoalkeepers => 'שוערים';

  @override
  String get positionDefenders => 'הגנה';

  @override
  String get positionMidfielders => 'קישור';

  @override
  String get positionForwards => 'התקפה';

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
  String playerHeightCm(int cm) {
    return '$cm ס״מ';
  }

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
  String get tablePlayedShort => 'מ';

  @override
  String get tableWonShort => 'נ';

  @override
  String get tableDrawnShort => 'ת';

  @override
  String get tableLostShort => 'ה';

  @override
  String get tableDiffShort => '+/-';

  @override
  String get tablePointsShort => 'נק\'';

  @override
  String get newsLatest => 'אחרונות';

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
  String get eventPenaltyMissed => 'פנדל הוחמץ';

  @override
  String get eventVar => 'בדיקת VAR';

  @override
  String get eventPeriodStart => 'תחילת המחצית';

  @override
  String get eventPeriodEnd => 'סוף המחצית';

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
  String get statYellowCards => 'כרטיסים צהובים';

  @override
  String get statRedCards => 'כרטיסים אדומים';

  @override
  String get matchesSegmentFixtures => 'משחקים';

  @override
  String get matchesSegmentStandings => 'טבלה';

  @override
  String get matchesSegmentResults => 'תוצאות';

  @override
  String get resultsEmpty => 'אין עדיין תוצאות';

  @override
  String matchRound(int number) {
    return 'מחזור $number';
  }

  @override
  String matchRoundOf(int number) {
    return 'שלב $number האחרונות';
  }

  @override
  String get matchRoundOfSixteen => 'שמינית הגמר';

  @override
  String get matchQuarterFinal => 'רבע הגמר';

  @override
  String get matchSemiFinal => 'חצי הגמר';

  @override
  String get matchFinal => 'הגמר';

  @override
  String get matchChampionshipRound => 'הפלייאוף העליון';

  @override
  String get matchRelegationRound => 'הפלייאוף התחתון';

  @override
  String get standingsNotes => 'הערות לטבלה';

  @override
  String standingsDeduction(String team, int points) {
    String _temp0 = intl.Intl.pluralLogic(
      points,
      locale: localeName,
      other: 'הורדו $points נקודות',
      one: 'הורדה נקודה אחת',
    );
    return '$team: $_temp0';
  }

  @override
  String get matchDetailsTitle => 'פרטי המשחק';

  @override
  String get tabOverview => 'סקירה';

  @override
  String get tabEvents => 'אירועים';

  @override
  String get timelineKickOff => 'שריקת הפתיחה';

  @override
  String get statsEmpty => 'לא נרשמו נתונים סטטיסטיים';

  @override
  String get tableGoals => 'שערים';

  @override
  String get eventTagCard => 'כרטיס';

  @override
  String get eventTagSub => 'חילוף';

  @override
  String get eventTagVar => 'VAR';

  @override
  String substitutionSemantics(String on, String off) {
    return '$on נכנס במקום $off';
  }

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

  @override
  String get actionApply => 'החלה';

  @override
  String get actionDone => 'סיום';

  @override
  String get actionOk => 'אישור';

  @override
  String get actionPay => 'לתשלום';

  @override
  String get actionOneFewer => 'אחד פחות';

  @override
  String get actionOneMore => 'אחד יותר';

  @override
  String get statePleaseWait => 'נא להמתין…';

  @override
  String get shopTitle => 'החנות';

  @override
  String get shopEmpty => 'אין עדיין מוצרים בחנות';

  @override
  String get shopErrorLoad => 'לא ניתן לטעון את החנות.';

  @override
  String get shopErrorProduct => 'לא ניתן לטעון את המוצר.';

  @override
  String get shopSoldOut => 'אזל המלאי';

  @override
  String get shopSizeLabel => 'מידה';

  @override
  String get shopChooseSize => 'בחרו מידה';

  @override
  String get shopAdding => 'מוסיף…';

  @override
  String get shopAddToBasket => 'הוספה לסל';

  @override
  String shopAddedToBasket(String size) {
    return '$size נוסף לסל';
  }

  @override
  String shopVariantSoldOut(String size) {
    return '$size — אזל המלאי';
  }

  @override
  String shopOnlyLeft(int count) {
    return 'נותרו $count בלבד';
  }

  @override
  String get shopCollectionNotice => 'ההזמנות נאספות באצטדיון. אין משלוחים.';

  @override
  String get cartTitle => 'הסל';

  @override
  String cartWithCount(int count) {
    return 'הסל ($count)';
  }

  @override
  String get cartEmpty => 'הסל שלך ריק';

  @override
  String get cartEmptyHint => 'כל מה שתוסיפו יישמר עבורכם.';

  @override
  String get cartErrorLoad => 'לא ניתן לטעון את הסל.';

  @override
  String get cartSubtotal => 'סכום ביניים';

  @override
  String get cartDiscount => 'הנחה';

  @override
  String cartDiscountWithCode(String code) {
    return 'הנחה ($code)';
  }

  @override
  String get cartTotal => 'סה״כ';

  @override
  String get fieldDiscountCode => 'קוד הנחה';

  @override
  String get cartSignInToPay => 'התחברו כדי לשלם. הסל שלכם יחכה לכם.';

  @override
  String get cartFixBasket => 'עדכנו את הסל כדי להמשיך';

  @override
  String cartPayAmount(String amount) {
    return 'לתשלום $amount';
  }

  @override
  String get cartCollectionNotice =>
      'ההזמנות נאספות באצטדיון. נעדכן אתכם כשההזמנה תהיה מוכנה.';

  @override
  String get cartOrderPlaced => 'ההזמנה בוצעה';

  @override
  String cartQuoteReference(String reference) {
    return 'ציינו …$reference באיסוף.';
  }

  @override
  String cartLineSize(String size) {
    return 'מידה: $size';
  }

  @override
  String get cartRemoveItem => 'הסרה מהסל';

  @override
  String get ticketsTitle => 'כרטיסים';

  @override
  String get ticketsMatchTickets => 'כרטיסים למשחק';

  @override
  String get ticketsNotOnSaleYet => 'הכרטיסים למשחק זה טרם נמכרים.';

  @override
  String ticketAvailableCount(int count) {
    return '$count זמינים';
  }

  @override
  String get ticketNotOnSale => 'לא במכירה';

  @override
  String get ticketHowMany => 'כמה כרטיסים?';

  @override
  String get ticketReserving => 'מבצע הזמנה…';

  @override
  String ticketReserveAmount(String amount) {
    return 'הזמנה ב־$amount';
  }

  @override
  String get ticketReservedForYou => 'שמור עבורך';

  @override
  String ticketHeldFor(String time) {
    return 'ההזמנה נשמרת $time';
  }

  @override
  String get ticketHoldExpired => 'ההזמנה פגה.';

  @override
  String get ticketStartingPayment => 'מתחיל תשלום…';

  @override
  String get ticketPaymentStartedTitle => 'התשלום החל';

  @override
  String get ticketPaymentStartedBody =>
      'הכרטיסים יופיעו בארנק שלך מיד עם אישור התשלום.';

  @override
  String get walletAddToPhone => 'הוסף לארנק בטלפון';

  @override
  String get walletPassUnavailable =>
      'כרטיסי הארנק עדיין לא זמינים. הכרטיס שלך פועל ממסך זה.';

  @override
  String get appealsTitle => 'ניהול וערעורים';

  @override
  String get appealsIntro =>
      'החלטות שהמנהלים קיבלו לגבי הפוסטים שלך, וכל ערעור שהגשת.';

  @override
  String get appealsEmpty =>
      'אין כאן דבר. לא התקבלו החלטות ניהול לגבי החשבון שלך.';

  @override
  String get appealActionHide => 'פוסט שלך הוסתר';

  @override
  String get appealActionRemove => 'פוסט שלך הוסר';

  @override
  String get appealActionSuspend => 'הושעית מפרסום';

  @override
  String get appealFileButton => 'ערער על כך';

  @override
  String get appealFileTitle => 'ערעור על ההחלטה';

  @override
  String get appealFileHint => 'הסבר מדוע לדעתך ההחלטה שגויה. מנהל יקרא זאת.';

  @override
  String get appealSubmit => 'שלח ערעור';

  @override
  String get appealStatusOpen => 'הערעור בבדיקה';

  @override
  String get appealStatusUpheld => 'הערעור נבדק — ההחלטה בעינה';

  @override
  String get appealStatusOverturned => 'הערעור התקבל — ההחלטה בוטלה';

  @override
  String get appealYourWords => 'מה שכתבת';

  @override
  String get appealModeratorReply => 'תגובת המנהל';

  @override
  String get appealTooShort => 'כתוב עוד מעט — המנהל צריך לשמוע את הצד שלך.';

  @override
  String get ticketsMyTickets => 'הכרטיסים שלי';

  @override
  String get ticketsWalletEmpty => 'אין לך כרטיסים עדיין.';

  @override
  String get ticketShowAtGate => 'הציגו את הקוד בכניסה';

  @override
  String get ticketCodeRefreshes => 'הקוד מתחדש — פתחו את האפליקציה באצטדיון.';

  @override
  String get membershipTitle => 'מנוי';

  @override
  String get membershipCurrentTier => 'המסלול שלך';

  @override
  String get membershipChangeOrRenew => 'שינוי או חידוש';

  @override
  String get membershipErrorLoad => 'לא ניתן לטעון את המנוי.';

  @override
  String get membershipSignInToJoin => 'התחברו כדי להצטרף.';

  @override
  String get membershipJoinForYear => 'הצטרפות לשנה';

  @override
  String get membershipPaymentStarted => 'התשלום החל. הכרטיס יופיע עם אישורו.';

  @override
  String membershipValidUntil(String date) {
    return 'בתוקף עד $date';
  }

  @override
  String membershipExpiryNotice(int days) {
    return 'המנוי שלך מסתיים בעוד $days ימים. חידוש עכשיו מוסיף שנה לתאריך הסיום, כך שלא תפסידו דבר בחידוש מוקדם.';
  }

  @override
  String membershipBenefitPoints(String multiplier) {
    return '$multiplier נקודות על הכול';
  }

  @override
  String membershipBenefitShopDiscount(int percent) {
    return '$percent% הנחה בחנות המועדון';
  }

  @override
  String membershipBenefitTicketPriority(int hours) {
    return 'כרטיסים $hours שעות לפני המכירה הכללית';
  }

  @override
  String get membershipBenefitSeasonTicket => 'מנוי לכל משחקי הבית';

  @override
  String get actionCancel => 'ביטול';

  @override
  String get actionSend => 'שליחה';

  @override
  String get actionMore => 'עוד';

  @override
  String get fansTab => 'אוהדים';

  @override
  String get postTitle => 'פוסט';

  @override
  String get postActionPost => 'פרסום';

  @override
  String get postComposeTitle => 'מה יש לכם להגיד';

  @override
  String get postComposeHint => 'מה תרצו לכתוב?';

  @override
  String get postPosting => 'מפרסם…';

  @override
  String get postModerationNotice =>
      'הפוסטים עוברים בקרה. תוכן פוגעני יוסר ועלול לשלול מכם את הזכות לפרסם.';

  @override
  String get postClubBadge => 'המועדון';

  @override
  String get postAuthorSupporter => 'אוהד';

  @override
  String get postActionLike => 'אהבתי';

  @override
  String get postActionUnlike => 'ביטול הלייק';

  @override
  String get postActionReply => 'תגובה';

  @override
  String get postActionStopReplying => 'ביטול התגובה';

  @override
  String postReplyingTo(String name) {
    return 'בתגובה ל־$name';
  }

  @override
  String get postCommentHint => 'הוסיפו תגובה';

  @override
  String get postNoComments => 'אין עדיין תגובות';

  @override
  String get postHiddenNotice => 'מנהל קהילה הסתיר את הפוסט הזה.';

  @override
  String get postGone => 'הפוסט הזה כבר לא כאן.';

  @override
  String get postErrorLoad => 'לא ניתן לטעון את הפוסט.';

  @override
  String get postFeedEmpty => 'עדיין אין כאן כלום — תהיו הראשונים לכתוב';

  @override
  String get postFeedNotOpenYet => 'פיד האוהדים עדיין לא נפתח';

  @override
  String get postFeedOpensLater => 'הוא ייפתח כשהמועדון יהיה מוכן.';

  @override
  String get postFeedErrorLoad => 'לא ניתן לטעון את פיד האוהדים';

  @override
  String get postActionReport => 'דיווח';

  @override
  String get postActionBlock => 'חסימה';

  @override
  String get postActionBlockSupporter => 'חסימת האוהד הזה';

  @override
  String postBlockConfirmTitle(String name) {
    return 'לחסום את $name?';
  }

  @override
  String get postBlockConfirmBody =>
      'לא תראו את הפוסטים שלו, והוא לא יראה את שלכם.';

  @override
  String get postReportWhy => 'למה אתם מדווחים על זה?';

  @override
  String get postReportThanks => 'הדיווח נשלח. מנהל קהילה יבדוק אותו.';

  @override
  String get postReportSpam => 'ספאם';

  @override
  String get postReportAbuse => 'התנהגות פוגענית';

  @override
  String get postReportHate => 'הסתה ושנאה';

  @override
  String get postReportHarassment => 'הטרדה';

  @override
  String get postReportViolence => 'אלימות';

  @override
  String get postReportIllegal => 'משהו לא חוקי';

  @override
  String get postReportOther => 'משהו אחר';

  @override
  String get postTimeNow => 'עכשיו';

  @override
  String postTimeMinutes(int count) {
    return '$count ד';
  }

  @override
  String postTimeHours(int count) {
    return '$count ש';
  }

  @override
  String postTimeDays(int count) {
    return '$count י';
  }

  @override
  String get pointsTitle => 'נקודות';

  @override
  String get pointsAndLeaderboard => 'נקודות ולוח המובילים';

  @override
  String get pointsYourPoints => 'הנקודות שלך';

  @override
  String pointsRankOf(int rank, int total) {
    return 'מקום $rank מתוך $total';
  }

  @override
  String get pointsLeaderboard => 'לוח המובילים';

  @override
  String get pointsLeaderboardEmpty => 'אף אחד עדיין לא צבר נקודות.';

  @override
  String get pointsHowEarned => 'איך צברתם אותן';

  @override
  String pointsBalanceAfter(int balance) {
    return 'יתרה אחרי: $balance';
  }

  @override
  String get pointsReasonPrediction => 'ניחוש תוצאה';

  @override
  String get pointsReasonPoll => 'הצבעה בסקר';

  @override
  String get pointsReasonCorrection => 'תיקון';

  @override
  String get lineupCaptainShort => 'ק';

  @override
  String get lineupCaptain => 'קפטן';

  @override
  String get lineupPositionGoalkeeper => 'שוער';

  @override
  String get lineupPositionDefender => 'מגן';

  @override
  String get lineupPositionMidfielder => 'קשר';

  @override
  String get lineupPositionForward => 'חלוץ';

  @override
  String lineupShirtNumber(int number) {
    return 'מספר $number';
  }

  @override
  String lineupFormation(String formation) {
    return 'מערך $formation';
  }

  @override
  String get lineupsPending => 'ההרכבים מתפרסמים כשעה לפני שריקת הפתיחה';

  @override
  String lineupCameOn(int minute) {
    return 'נכנס בדקה $minute';
  }

  @override
  String lineupWentOff(int minute) {
    return 'הוחלף בדקה $minute';
  }

  @override
  String lineupGoals(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count שערים',
      two: 'שני שערים',
      one: 'שער אחד',
    );
    return '$_temp0';
  }

  @override
  String get resetPasswordPasteHint =>
      'אפשר להדביק את הקישור המלא, אם זה נוח יותר';

  @override
  String get socialContinueWithApple => 'המשך עם Apple';

  @override
  String get socialContinueWithGoogle => 'המשך באמצעות חשבון Google';

  @override
  String get socialDividerOr => 'או';

  @override
  String socialSignInNotInThisBuild(String provider) {
    return 'התחברות באמצעות $provider עדיין לא זמינה בגרסה הזו של האפליקציה. אפשר להתחבר עם כתובת הדוא״ל במקום.';
  }

  @override
  String socialSignInUnavailable(String provider) {
    return 'התחברות באמצעות $provider עדיין לא זמינה. אפשר להתחבר עם כתובת הדוא״ל במקום.';
  }

  @override
  String socialSignInInvalidToken(String provider) {
    return 'לא הצלחנו לאמת את ההתחברות באמצעות $provider. נסו שוב.';
  }

  @override
  String socialSignInEmailRequired(String provider) {
    return 'חשבון ה-$provider שלכם לא שיתף כתובת דוא״ל, ואנחנו צריכים אותה כדי ליצור את החשבון. נסו שוב ואשרו את שיתוף הכתובת, או הירשמו עם כתובת הדוא״ל.';
  }

  @override
  String get socialSignInAccountUnavailable =>
      'אי אפשר להתחבר לחשבון הזה. אם נראה לכם שזו טעות, פנו למועדון.';

  @override
  String get socialSignInDifferentMethod =>
      'כתובת הדוא״ל הזו כבר משויכת לשיטת התחברות אחרת. נסו להתחבר בשיטה ההיא.';

  @override
  String socialSignInFailed(String provider) {
    return 'ההתחברות באמצעות $provider לא הושלמה. נסו שוב.';
  }

  @override
  String socialSignInTryAgainShortly(String provider) {
    return 'לא הצלחנו להשלים את ההתחברות באמצעות $provider כרגע. נסו שוב בעוד רגע.';
  }

  @override
  String get adminTitle => 'ניהול המועדון';

  @override
  String get adminSubtitle => 'נהלו את מה שהאוהדים רואים באפליקציה.';

  @override
  String get adminNews => 'חדשות';

  @override
  String get adminNewsSubtitle => 'כתיבה, עריכה ופרסום של כתבות';

  @override
  String get adminShop => 'חנות';

  @override
  String get adminShopSubtitle => 'מוצרים, תמונות, מידות ומלאי';

  @override
  String get adminVideos => 'BSTV';

  @override
  String get adminVideosSubtitle => 'הוספה ופרסום של סרטוני המועדון';

  @override
  String get adminMoreOnWeb =>
      'משחקים, כרטיסים, סקרים וניהול תגובות מנוהלים בלוח הניהול באתר.';

  @override
  String get adminNewArticle => 'כתבה חדשה';

  @override
  String get adminEditArticle => 'עריכת כתבה';

  @override
  String get adminNewProduct => 'מוצר חדש';

  @override
  String get adminEditProduct => 'עריכת מוצר';

  @override
  String get adminNewVideo => 'סרטון חדש';

  @override
  String get adminEditVideo => 'עריכת סרטון';

  @override
  String get adminStatusDraft => 'טיוטה';

  @override
  String get adminStatusScheduled => 'מתוזמן';

  @override
  String get adminStatusPublished => 'פורסם';

  @override
  String get adminStatusArchived => 'בארכיון';

  @override
  String get adminStatusOnSale => 'במכירה';

  @override
  String get adminLanguageArabic => 'ערבית';

  @override
  String get adminLanguageHebrew => 'עברית';

  @override
  String get adminLanguageEnglish => 'אנגלית';

  @override
  String get adminFieldTitle => 'כותרת';

  @override
  String get adminFieldSummary => 'תקציר (לא חובה)';

  @override
  String get adminFieldBody => 'טקסט הכתבה';

  @override
  String get adminFieldName => 'שם';

  @override
  String get adminFieldDescription => 'תיאור (לא חובה)';

  @override
  String get adminFieldCategory => 'קטגוריה';

  @override
  String get adminNoCategory => 'ללא קטגוריה';

  @override
  String get adminFieldFeatured => 'מודגש';

  @override
  String get adminFeaturedArticleHint => 'מוצג בגדול בראש החדשות';

  @override
  String get adminFeaturedVideoHint => 'מוצג ראשון ב-BSTV';

  @override
  String get adminFieldPrice => 'מחיר (₪)';

  @override
  String get adminFieldVideoUrl => 'קישור לסרטון';

  @override
  String get adminVideoUrlHint =>
      'קישור https://‎ לקובץ MP4 או לשידור HLS ‏(.m3u8)';

  @override
  String get adminFieldDuration => 'אורך (דקות:שניות)';

  @override
  String get adminDurationHint => 'השאירו ריק כדי לקרוא אותו מהסרטון';

  @override
  String get adminTitlesSection => 'כותרות וטקסט';

  @override
  String get adminTitlesHint =>
      'מלאו לפחות שפה אחת. האוהדים רואים את השפה שלהם כשהיא קיימת, ואחרת ערבית.';

  @override
  String get adminPhoto => 'תמונה';

  @override
  String get adminCoverPhoto => 'תמונת שער';

  @override
  String get adminThumbnail => 'תמונה ממוזערת';

  @override
  String get adminChoosePhoto => 'בחירה מהגלריה';

  @override
  String get adminTakePhoto => 'צילום תמונה';

  @override
  String get adminRemovePhoto => 'הסרת התמונה';

  @override
  String get adminPhotoDescription => 'תיאור התמונה (לקוראי מסך)';

  @override
  String get adminPhotoDescriptionHint => 'אם יישאר ריק, תשמש הכותרת';

  @override
  String get adminPhotoUploading => 'מעלה תמונה…';

  @override
  String get adminPhotoNeedsDescription =>
      'הוסיפו כותרת או תארו את התמונה לפני שבוחרים אותה.';

  @override
  String get adminPhotoUnsupported =>
      'פורמט התמונה אינו נתמך. השתמשו ב-JPEG, ‏PNG או WebP.';

  @override
  String get adminPhotoTooLarge => 'גודל התמונה חייב להיות פחות מ-8MB.';

  @override
  String get adminPhotoUploadFailed => 'התמונה לא הועלתה. נסו שוב.';

  @override
  String get adminPhotoNoAccess => 'לחשבון הזה אין הרשאה להעלות תמונות.';

  @override
  String get adminSave => 'שמירה';

  @override
  String get adminSaved => 'נשמר';

  @override
  String get adminPublish => 'פרסום';

  @override
  String get adminPublishedNow => 'פורסם — האוהדים רואים את זה עכשיו';

  @override
  String get adminUnpublish => 'ביטול פרסום';

  @override
  String get adminArchive => 'העברה לארכיון';

  @override
  String get adminDelete => 'מחיקה';

  @override
  String get adminPutOnSale => 'העלאה למכירה';

  @override
  String get adminMoveToDraft => 'החזרה לטיוטה';

  @override
  String get adminCancel => 'ביטול';

  @override
  String get adminDeleteVideoTitle => 'למחוק את הסרטון?';

  @override
  String get adminDeleteVideoBody =>
      'הוא ייעלם מהאפליקציה ולא ניתן יהיה לשחזר אותו.';

  @override
  String get adminDiscardTitle => 'לבטל את השינויים?';

  @override
  String get adminDiscardBody => 'השינויים שלכם לא נשמרו.';

  @override
  String get adminDiscard => 'ביטול שינויים';

  @override
  String get adminKeepEditing => 'המשך עריכה';

  @override
  String adminStatusLabel(String status) {
    return 'סטטוס: $status';
  }

  @override
  String get adminNeedOneLanguage => 'מלאו כותרת וטקסט לפחות בשפה אחת.';

  @override
  String adminLanguageIncomplete(String language) {
    return '$language: מלאו גם כותרת וגם טקסט, או השאירו את שניהם ריקים.';
  }

  @override
  String get adminNeedVideoTitle => 'הוסיפו כותרת לפחות בשפה אחת.';

  @override
  String adminLanguageNeedsTitle(String language) {
    return '$language: הוסיפו כותרת או מחקו את התיאור.';
  }

  @override
  String get adminNeedArabicName => 'השם בערבית הוא חובה.';

  @override
  String get adminInvalidPrice => 'הזינו מחיר בשקלים, למשל 249 או 249.90.';

  @override
  String get adminInvalidVideoUrl => 'הקישור לסרטון חייב להתחיל ב-https://';

  @override
  String get adminInvalidDuration => 'הזינו את האורך כדקות:שניות, למשל 4:35.';

  @override
  String get adminDurationUndetected =>
      'לא הצלחנו לקרוא את אורך הסרטון. בדקו את הקישור או הזינו את האורך כדקות:שניות.';

  @override
  String get adminCheckingVideo => 'קורא את הסרטון…';

  @override
  String get adminInvalidQuantity => 'הזינו מספר שלם, למשל 12 או ‎-3.';

  @override
  String get adminNeedSku => 'קוד מלאי הוא חובה.';

  @override
  String get adminSizes => 'מידות ומלאי';

  @override
  String get adminNoSizes =>
      'אין עדיין מידות. הוסיפו מידה לפני שמעלים את המוצר למכירה.';

  @override
  String get adminSaveProductFirst => 'שמרו קודם את המוצר ואז הוסיפו מידות.';

  @override
  String get adminAddSize => 'הוספת מידה';

  @override
  String get adminEditSize => 'עריכת מידה';

  @override
  String get adminFieldSize => 'מידה (למשל M או 42; ריק למידה אחת)';

  @override
  String get adminOneSize => 'מידה אחת';

  @override
  String get adminFieldSku => 'קוד מלאי';

  @override
  String get adminFieldOpeningStock => 'מלאי התחלתי';

  @override
  String get adminSizeOnSale => 'זמין לקנייה';

  @override
  String adminVariantLine(String price, int available, int reserved) {
    return '$price · $available זמינים · $reserved שמורים';
  }

  @override
  String adminProductLine(String price, int available) {
    return '$price · $available זמינים';
  }

  @override
  String get adminSoldOut => 'אזל';

  @override
  String get adminLowStock => 'מלאי נמוך';

  @override
  String get adminMoveStock => 'עדכון מלאי';

  @override
  String get adminStockReason => 'סיבה';

  @override
  String get adminStockReceived => 'התקבל';

  @override
  String get adminStockAdjustment => 'ספירה / תיקון';

  @override
  String get adminStockReturned => 'הוחזר';

  @override
  String get adminStockChange => 'שינוי (‎+12 נוסף, ‎-3 הוסר)';

  @override
  String get adminStockNote => 'הערה (לא חובה)';

  @override
  String adminOnHand(int count) {
    return 'במלאי: $count';
  }

  @override
  String get adminEmptyNews => 'אין עדיין כתבות. הקישו + כדי לכתוב את הראשונה.';

  @override
  String get adminEmptyShop =>
      'אין עדיין מוצרים. הקישו + כדי להוסיף את הראשון.';

  @override
  String get adminEmptyVideos =>
      'אין עדיין סרטונים. הקישו + כדי להוסיף את הראשון.';

  @override
  String get adminUntitled => 'ללא כותרת';

  @override
  String adminLanguageNeedsName(String language) {
    return '$language: הוסיפו שם או מחקו את התיאור.';
  }

  @override
  String get adminJuniorSubtitle => 'סיפורים ותמונות לאוהדים הצעירים שלנו';

  @override
  String get adminNewJuniorStory => 'סיפור ג׳וניור חדש';

  @override
  String get adminEmptyJunior =>
      'אין עדיין סיפורי ג׳וניור. הקישו + כדי לכתוב את הראשון.';

  @override
  String get adminFanPageSubtitle =>
      'פוסטים של המועדון עם תמונות, שאפשר להצמיד למעלה';

  @override
  String get adminNewPost => 'פוסט חדש';

  @override
  String get adminEditPost => 'עריכת פוסט';

  @override
  String get adminEmptyFanPosts =>
      'אין עדיין פוסטים של המועדון. הקישו + כדי לכתוב את הראשון.';

  @override
  String get adminFieldPostText => 'מה תרצו לספר לאוהדים?';

  @override
  String get adminPinPost => 'הצמדה למעלה';

  @override
  String get adminPinPostHint =>
      'פוסטים מוצמדים נשארים מעל כל השאר בעמוד האוהדים.';

  @override
  String get adminPinnedLabel => 'מוצמד';

  @override
  String get adminFanPageClosed =>
      'עמוד האוהדים סגור כרגע לאוהדים. הפוסטים שלכם נשמרים ויופיעו ברגע שייפתח — פותחים אותו בממשק הניהול באתר, תחת Flags.';

  @override
  String get adminFanPageOpen =>
      'עמוד האוהדים פתוח: האוהדים רואים את הפוסטים האלה עכשיו.';

  @override
  String get adminPostNeedsText => 'כתבו משהו קודם.';

  @override
  String get adminPosted => 'פורסם';

  @override
  String get adminDeletePostTitle => 'למחוק את הפוסט?';

  @override
  String get adminDeletePostBody =>
      'הוא ייעלם מעמוד האוהדים יחד עם הלייקים והתגובות, ולא ניתן לשחזר אותו.';

  @override
  String adminPostStats(int likes, int comments) {
    return 'לייקים: $likes · תגובות: $comments';
  }

  @override
  String get adminStatusLive => 'פורסם';

  @override
  String get adminStatusHidden => 'מוסתר';

  @override
  String get adminPostHiddenNote =>
      'מנהל קהילה הסתיר את הפוסט, ולכן האוהדים לא רואים אותו.';

  @override
  String get adminDeleteArticleTitle => 'למחוק את הכתבה?';

  @override
  String get adminDeleteJuniorTitle => 'למחוק את סיפור הג׳וניור?';

  @override
  String get adminDeleteArticleBody =>
      'הוא ייעלם מהאפליקציה מיד, ואי אפשר לבטל זאת.';

  @override
  String get adminDeleteProductTitle => 'למחוק את המוצר?';

  @override
  String get adminDeleteProductBody =>
      'הוא יוסר מהחנות ומהרשימה הזו. הזמנות קודמות שומרות על הפרטים שלהן.';

  @override
  String get adminDeleted => 'נמחק';
}
