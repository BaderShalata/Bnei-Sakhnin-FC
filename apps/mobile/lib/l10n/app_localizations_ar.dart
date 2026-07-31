// ignore: unused_import
import 'package:intl/intl.dart' as intl;
import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Arabic (`ar`).
class AppLocalizationsAr extends AppLocalizations {
  AppLocalizationsAr([String locale = 'ar']) : super(locale);

  @override
  String get appTitle => 'بني سخنين';

  @override
  String get designSystemTitle => 'نظام التصميم';

  @override
  String get sectionColour => 'الألوان';

  @override
  String get sectionTypography => 'الخطوط';

  @override
  String get sectionSpacing => 'المسافات';

  @override
  String get sectionRadius => 'الاستدارة';

  @override
  String get sectionMotion => 'الحركة';

  @override
  String get sectionTouchTargets => 'مناطق اللمس';

  @override
  String get sectionStates => 'الحالات';

  @override
  String get stateLoading => 'جارٍ التحميل';

  @override
  String get stateEmpty => 'لا يوجد محتوى';

  @override
  String get stateError => 'حدث خطأ';

  @override
  String get stateOffline => 'لا يوجد اتصال';

  @override
  String get actionRetry => 'إعادة المحاولة';

  @override
  String get themeLight => 'فاتح';

  @override
  String get themeDark => 'داكن';

  @override
  String get languageLabel => 'اللغة';

  @override
  String get touchTargetNote => 'الحد الأدنى ٤٨×٤٨';

  @override
  String get signInSubtitle => 'سجّل الدخول لمتابعة النادي';

  @override
  String get fieldEmail => 'البريد الإلكتروني';

  @override
  String get fieldPassword => 'كلمة المرور';

  @override
  String get fieldDisplayName => 'الاسم المعروض';

  @override
  String get actionSignIn => 'تسجيل الدخول';

  @override
  String get actionSignOut => 'تسجيل الخروج';

  @override
  String get actionCreateAccount => 'إنشاء حساب';

  @override
  String get actionBackToSignIn => 'العودة لتسجيل الدخول';

  @override
  String get showPassword => 'إظهار كلمة المرور';

  @override
  String get hidePassword => 'إخفاء كلمة المرور';

  @override
  String get errorEmailInvalid => 'أدخل بريدًا إلكترونيًا صحيحًا';

  @override
  String get errorPasswordRequired => 'أدخل كلمة المرور';

  @override
  String get errorPasswordTooShort =>
      'يجب أن تكون كلمة المرور ١٢ حرفًا على الأقل';

  @override
  String get passwordHint =>
      '١٢ حرفًا على الأقل. عبارة تتذكّرها أفضل من كلمة قصيرة معقّدة.';

  @override
  String get checkYourEmailTitle => 'تحقّق من بريدك الإلكتروني';

  @override
  String checkYourEmailBody(String email) {
    return 'أرسلنا رابط تفعيل إلى $email. افتح الرابط لتفعيل حسابك.';
  }

  @override
  String get homeSignedInTitle => 'تم تسجيل الدخول';

  @override
  String get homeSignedInBody => 'حسابك متصل بالخادم. ستُضاف الأقسام تباعًا.';

  @override
  String get homeAccountId => 'معرّف الحساب';

  @override
  String get newsTab => 'الأخبار';

  @override
  String get newsEmpty => 'لا توجد أخبار بعد';

  @override
  String get notAvailableInYourLanguage => 'غير متوفر بلغتك';

  @override
  String get coachingStaff => 'الجهاز الفني';

  @override
  String get featured => 'مميّز';

  @override
  String get today => 'اليوم';

  @override
  String get yesterday => 'أمس';

  @override
  String daysAgo(int count) {
    return 'قبل $count أيام';
  }

  @override
  String get accountTab => 'حسابي';

  @override
  String get matchesTab => 'المباريات';

  @override
  String get matchesEmpty => 'لا توجد مباريات';

  @override
  String get nextMatch => 'المباراة القادمة';

  @override
  String get matchLive => 'مباشر';

  @override
  String get kickOffNow => 'انطلقت المباراة';

  @override
  String get sectionFixtures => 'المباريات القادمة';

  @override
  String get sectionResults => 'النتائج';

  @override
  String get unitDays => 'يوم';

  @override
  String get unitHours => 'ساعة';

  @override
  String get unitMinutes => 'دقيقة';

  @override
  String get unitSeconds => 'ثانية';

  @override
  String get squadTab => 'الفريق';

  @override
  String get squadEmpty => 'لا توجد بيانات الفريق';

  @override
  String get positionGoalkeepers => 'حراس المرمى';

  @override
  String get positionDefenders => 'المدافعون';

  @override
  String get positionMidfielders => 'لاعبو الوسط';

  @override
  String get positionForwards => 'المهاجمون';

  @override
  String get statAppearances => 'مباريات';

  @override
  String get statGoals => 'أهداف';

  @override
  String get statAssists => 'تمريرات حاسمة';

  @override
  String get factAge => 'العمر';

  @override
  String get factHeight => 'الطول';

  @override
  String get factNationality => 'الجنسية';

  @override
  String playerStatLine(int apps, int goals, int assists) {
    return '$apps مباراة · $goals هدف · $assists تمريرة';
  }

  @override
  String get standingsTitle => 'جدول الترتيب';

  @override
  String get standingsEmpty => 'لا يوجد جدول ترتيب';

  @override
  String get tableTeam => 'الفريق';

  @override
  String get tablePlayed => 'لعب';

  @override
  String get tableWon => 'فاز';

  @override
  String get tableDrawn => 'تعادل';

  @override
  String get tableLost => 'خسر';

  @override
  String get tableGoalDifference => 'الفارق';

  @override
  String get tablePoints => 'نقاط';

  @override
  String get tableForm => 'آخر ٥';

  @override
  String get tabTimeline => 'الأحداث';

  @override
  String get tabLineups => 'التشكيلة';

  @override
  String get tabStats => 'إحصائيات';

  @override
  String get timelineEmpty => 'لا توجد أحداث مسجلة';

  @override
  String get lineupStarting => 'التشكيلة الأساسية';

  @override
  String get lineupBench => 'البدلاء';

  @override
  String get assistedBy => 'صناعة';

  @override
  String get eventGoal => 'هدف';

  @override
  String get eventOwnGoal => 'هدف عكسي';

  @override
  String get eventPenalty => 'ركلة جزاء';

  @override
  String get eventYellowCard => 'بطاقة صفراء';

  @override
  String get eventRedCard => 'بطاقة حمراء';

  @override
  String get eventSubstitution => 'تبديل';

  @override
  String get statPossession => 'الاستحواذ %';

  @override
  String get statShots => 'التسديدات';

  @override
  String get statShotsOnTarget => 'على المرمى';

  @override
  String get statCorners => 'الركنيات';

  @override
  String get statFouls => 'الأخطاء';

  @override
  String get statOffsides => 'تسلل';

  @override
  String get notificationSettings => 'الإشعارات';

  @override
  String get notifyAboutSection => 'أعلمني عن';

  @override
  String get notifyNews => 'الأخبار';

  @override
  String get notifyMatches => 'المباريات';

  @override
  String get notifyGoals => 'الأهداف';

  @override
  String get notifyTickets => 'التذاكر';

  @override
  String get notifyStore => 'المتجر';

  @override
  String get notifyCommunity => 'المجتمع';

  @override
  String get notifyFavouritePlayers => 'لاعبيّ المفضلون';

  @override
  String get marketingSection => 'العروض التسويقية';

  @override
  String get marketingExplanation =>
      'منفصلة عن إشعارات الخدمة. إيقافها لا يؤثر على تأكيدات التذاكر أو الطلبات.';

  @override
  String get notifyMarketing => 'العروض والتخفيضات';

  @override
  String get quietHoursSection => 'ساعات الهدوء';

  @override
  String get quietHoursNone => 'غير مفعّلة';

  @override
  String quietHoursSet(String start, String end) {
    return 'من $start إلى $end';
  }

  @override
  String get searchTitle => 'بحث';

  @override
  String get searchHint => 'ابحث في الأخبار واللاعبين';

  @override
  String get searchPrompt => 'اكتب حرفين على الأقل للبحث';

  @override
  String searchNoResults(String term) {
    return 'لا نتائج لـ «$term»';
  }

  @override
  String get searchClear => 'مسح';

  @override
  String get follow => 'متابعة';

  @override
  String get following => 'تتم المتابعة';

  @override
  String get followExplanation =>
      'سنعلمك عندما يسجّل، إذا كانت إشعارات «لاعبيّ المفضلون» مفعّلة.';

  @override
  String get followedPlayers => 'لاعبيّ';

  @override
  String get noFollowedPlayers => 'لا تتابع أي لاعب بعد';

  @override
  String get errorGeneric => 'حدث خطأ. حاول مرة أخرى.';

  @override
  String get errorOffline => 'لا يوجد اتصال. تحقق من الشبكة وحاول مرة أخرى.';

  @override
  String get errorNotFound => 'لم يتم العثور على هذا المحتوى.';

  @override
  String get errorRateLimited =>
      'محاولات كثيرة. انتظر قليلاً ثم حاول مرة أخرى.';

  @override
  String get errorForbidden => 'ليس لديك صلاحية لهذا الإجراء.';

  @override
  String get errorSessionEnded => 'انتهت الجلسة. يرجى تسجيل الدخول مرة أخرى.';

  @override
  String get forgotPasswordLink => 'نسيت كلمة المرور؟';

  @override
  String get forgotPasswordTitle => 'إعادة تعيين كلمة المرور';

  @override
  String get forgotPasswordBody =>
      'سنرسل لك رابطًا بالبريد. يُستخدم مرة واحدة وينتهي خلال ساعة.';

  @override
  String get forgotPasswordAction => 'أرسل الرابط';

  @override
  String get forgotPasswordSent =>
      'إذا كان لهذا العنوان حساب، فالرابط في طريقه إليك. تفقّد بريدك.';

  @override
  String get resetPasswordTitle => 'اختر كلمة مرور جديدة';

  @override
  String get resetPasswordBody =>
      'سيتم تسجيل الخروج من جميع الأجهزة، بما فيها هذا الجهاز.';

  @override
  String get resetPasswordAction => 'تغيير كلمة المرور';

  @override
  String get resetPasswordDone =>
      'تم تغيير كلمة المرور. يُرجى تسجيل الدخول من جديد.';

  @override
  String get resetPasswordTokenLabel => 'الرمز من البريد';

  @override
  String get newPasswordLabel => 'كلمة المرور الجديدة';

  @override
  String get actionBuyTickets => 'شراء التذاكر';

  @override
  String get matchVersus => 'ضد';

  @override
  String get pollMotm => 'رجل المباراة';

  @override
  String get pollGeneric => 'استطلاع';

  @override
  String get actionVote => 'صوّت';

  @override
  String get pollThanks => 'شكرًا — تم تسجيل صوتك.';

  @override
  String get pollClosed => 'انتهى التصويت.';
}
