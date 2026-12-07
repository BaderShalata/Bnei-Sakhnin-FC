// ignore_for_file: deprecated_member_use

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
  String get sectionImagery => 'صور النادي';

  @override
  String get sectionWorld => 'الكشافات والتيفو';

  @override
  String get showcaseTurnCards => 'اقلب البطاقات';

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
  String get actionContinueAsGuest => 'المتابعة كضيف';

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
  String get homeTab => 'الرئيسية';

  @override
  String get fixturesTab => 'المباريات';

  @override
  String get videosTab => 'فيديو';

  @override
  String get videosEmpty => 'لا توجد فيديوهات بعد';

  @override
  String get videoPlay => 'تشغيل';

  @override
  String get videoPause => 'إيقاف مؤقت';

  @override
  String get videoReplay => 'إعادة التشغيل';

  @override
  String get videoSeek => 'موضع التشغيل';

  @override
  String get videoLoading => 'جارٍ تحميل الفيديو';

  @override
  String get videoPlaybackError =>
      'تعذّر تشغيل الفيديو الآن. تحقّق من اتصالك ثم أعد المحاولة.';

  @override
  String videoHours(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count ساعة',
      many: '$count ساعة',
      few: '$count ساعات',
      two: 'ساعتان',
      one: 'ساعة واحدة',
    );
    return '$_temp0';
  }

  @override
  String videoMinutes(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count دقيقة',
      many: '$count دقيقة',
      few: '$count دقائق',
      two: 'دقيقتان',
      one: 'دقيقة واحدة',
    );
    return '$_temp0';
  }

  @override
  String videoSeconds(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count ثانية',
      many: '$count ثانية',
      few: '$count ثوانٍ',
      two: 'ثانيتان',
      one: 'ثانية واحدة',
    );
    return '$_temp0';
  }

  @override
  String videoDurationPair(String first, String second) {
    return '$first و$second';
  }

  @override
  String videoPositionOf(String elapsed, String total) {
    return '$elapsed من $total';
  }

  @override
  String get moreTab => 'المزيد';

  @override
  String get moreClose => 'إغلاق';

  @override
  String get settingsTitle => 'الإعدادات';

  @override
  String get settingsLanguageDevice => 'لغة الجهاز';

  @override
  String get settingsAppearance => 'المظهر';

  @override
  String get settingsThemeSystem => 'حسب الجهاز';

  @override
  String get settingsNotificationsSignIn => 'سجّل الدخول لاختيار إشعاراتك';

  @override
  String get fanPageTitle => 'صفحة الجمهور';

  @override
  String get sakhninJuniorTitle => 'سخنين جونيور';

  @override
  String get sakhninJuniorNotOpenYet => 'صفحة سخنين جونيور لم تُفتح بعد';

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
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'قبل $count يوم',
      many: 'قبل $count يومًا',
      few: 'قبل $count أيام',
      two: 'قبل يومين',
      one: 'قبل يوم',
    );
    return '$_temp0';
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
  String get matchFullTime => 'نهاية المباراة';

  @override
  String get matchHalfTime => 'استراحة بين الشوطين';

  @override
  String get matchPostponed => 'مباراة مؤجّلة';

  @override
  String get matchCancelled => 'مباراة ملغاة';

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
  String get unitPoints => 'نقطة';

  @override
  String countdownKickoffIn(String time) {
    return 'تنطلق المباراة بعد $time';
  }

  @override
  String countdownDays(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count يوم',
      many: '$count يومًا',
      few: '$count أيام',
      two: 'يومين',
      one: 'يوم واحد',
    );
    return '$_temp0';
  }

  @override
  String countdownHours(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count ساعة',
      many: '$count ساعة',
      few: '$count ساعات',
      two: 'ساعتين',
      one: 'ساعة واحدة',
    );
    return '$_temp0';
  }

  @override
  String countdownMinutes(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count دقيقة',
      many: '$count دقيقة',
      few: '$count دقائق',
      two: 'دقيقتين',
      one: 'دقيقة واحدة',
    );
    return '$_temp0';
  }

  @override
  String get countdownUnderAMinute => 'أقل من دقيقة';

  @override
  String countdownPair(String first, String second) {
    return '$first و$second';
  }

  @override
  String get actionMatchDetails => 'تفاصيل المباراة';

  @override
  String matchLiveMinute(int minute) {
    return 'الدقيقة $minute';
  }

  @override
  String scorelineSemantics(
    String home,
    int homeScore,
    String away,
    int awayScore,
  ) {
    return '$home $homeScore، $away $awayScore';
  }

  @override
  String get resultWin => 'فوز';

  @override
  String get resultDraw => 'تعادل';

  @override
  String get resultLoss => 'خسارة';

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
    return '$position. $team. النقاط $points. لعب $played، فاز $won، تعادل $drawn، خسر $lost، فارق الأهداف $difference.';
  }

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
  String playerHeightCm(int cm) {
    return '$cm سم';
  }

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
  String get tableForm => 'آخر 5';

  @override
  String get tablePlayedShort => 'ل';

  @override
  String get tableWonShort => 'ف';

  @override
  String get tableDrawnShort => 'ت';

  @override
  String get tableLostShort => 'خ';

  @override
  String get tableDiffShort => '+/-';

  @override
  String get tablePointsShort => 'نق';

  @override
  String get newsLatest => 'آخر الأخبار';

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
  String get eventPenaltyMissed => 'ركلة جزاء ضائعة';

  @override
  String get eventVar => 'مراجعة الفيديو';

  @override
  String get eventPeriodStart => 'بداية الشوط';

  @override
  String get eventPeriodEnd => 'نهاية الشوط';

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
  String get statYellowCards => 'البطاقات الصفراء';

  @override
  String get statRedCards => 'البطاقات الحمراء';

  @override
  String get matchesSegmentFixtures => 'المباريات';

  @override
  String get matchesSegmentStandings => 'الترتيب';

  @override
  String get matchesSegmentResults => 'النتائج';

  @override
  String get resultsEmpty => 'لا توجد نتائج بعد';

  @override
  String matchRound(int number) {
    return 'الجولة $number';
  }

  @override
  String matchRoundOf(int number) {
    return 'دور الـ$number';
  }

  @override
  String get matchRoundOfSixteen => 'دور الـ16';

  @override
  String get matchQuarterFinal => 'ربع النهائي';

  @override
  String get matchSemiFinal => 'نصف النهائي';

  @override
  String get matchFinal => 'النهائي';

  @override
  String get matchChampionshipRound => 'البلاي أوف العلوي';

  @override
  String get matchRelegationRound => 'البلاي أوف السفلي';

  @override
  String get standingsNotes => 'ملاحظات الجدول';

  @override
  String standingsDeduction(String team, int points) {
    String _temp0 = intl.Intl.pluralLogic(
      points,
      locale: localeName,
      other: 'خُصمت $points نقطة',
      many: 'خُصمت $points نقطة',
      few: 'خُصمت $points نقاط',
      two: 'خُصمت نقطتان',
      one: 'خُصمت نقطة واحدة',
    );
    return '$team: $_temp0';
  }

  @override
  String get matchDetailsTitle => 'تفاصيل المباراة';

  @override
  String get tabOverview => 'نظرة عامة';

  @override
  String get tabEvents => 'الأحداث';

  @override
  String get timelineKickOff => 'صافرة البداية';

  @override
  String get statsEmpty => 'لا توجد إحصائيات مسجلة';

  @override
  String get tableGoals => 'الأهداف';

  @override
  String get eventTagCard => 'بطاقة';

  @override
  String get eventTagSub => 'تبديل';

  @override
  String get eventTagVar => 'الفار';

  @override
  String substitutionSemantics(String on, String off) {
    return 'دخول $on بدلًا من $off';
  }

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

  @override
  String get actionApply => 'تطبيق';

  @override
  String get actionDone => 'تم';

  @override
  String get actionOk => 'حسنًا';

  @override
  String get actionPay => 'ادفع';

  @override
  String get actionOneFewer => 'واحد أقل';

  @override
  String get actionOneMore => 'واحد أكثر';

  @override
  String get statePleaseWait => 'يُرجى الانتظار…';

  @override
  String get shopTitle => 'المتجر';

  @override
  String get shopEmpty => 'لا توجد منتجات في المتجر بعد';

  @override
  String get shopErrorLoad => 'تعذّر تحميل المتجر.';

  @override
  String get shopErrorProduct => 'تعذّر تحميل هذا المنتج.';

  @override
  String get shopSoldOut => 'نفدت الكمية';

  @override
  String get shopSizeLabel => 'المقاس';

  @override
  String get shopChooseSize => 'اختر المقاس';

  @override
  String get shopAdding => 'جارٍ الإضافة…';

  @override
  String get shopAddToBasket => 'أضف إلى السلة';

  @override
  String shopAddedToBasket(String size) {
    return 'تمت إضافة $size إلى سلتك';
  }

  @override
  String shopVariantSoldOut(String size) {
    return '$size — نفدت الكمية';
  }

  @override
  String shopOnlyLeft(int count) {
    return 'لم يتبقَّ سوى $count';
  }

  @override
  String get shopCollectionNotice => 'تُستلم الطلبات من الملعب. لا يوجد توصيل.';

  @override
  String get cartTitle => 'السلة';

  @override
  String cartWithCount(int count) {
    return 'السلة ($count)';
  }

  @override
  String get cartEmpty => 'سلتك فارغة';

  @override
  String get cartEmptyHint => 'كل ما تضيفه يُحفظ لك.';

  @override
  String get cartErrorLoad => 'تعذّر تحميل سلتك.';

  @override
  String get cartSubtotal => 'المجموع الفرعي';

  @override
  String get cartDiscount => 'الخصم';

  @override
  String cartDiscountWithCode(String code) {
    return 'الخصم ($code)';
  }

  @override
  String get cartTotal => 'الإجمالي';

  @override
  String get fieldDiscountCode => 'رمز الخصم';

  @override
  String get cartSignInToPay =>
      'سجّل الدخول لإتمام الدفع. ستبقى سلتك في انتظارك.';

  @override
  String get cartFixBasket => 'عدّل سلتك للمتابعة';

  @override
  String cartPayAmount(String amount) {
    return 'ادفع $amount';
  }

  @override
  String get cartCollectionNotice =>
      'تُستلم الطلبات من الملعب. سنُعلمك عندما يصبح طلبك جاهزًا.';

  @override
  String get cartOrderPlaced => 'تم تأكيد الطلب';

  @override
  String cartQuoteReference(String reference) {
    return 'اذكر …$reference عند الاستلام.';
  }

  @override
  String cartLineSize(String size) {
    return 'المقاس: $size';
  }

  @override
  String get cartRemoveItem => 'إزالة من السلة';

  @override
  String get ticketsTitle => 'التذاكر';

  @override
  String get ticketsMatchTickets => 'تذاكر المباراة';

  @override
  String get ticketsNotOnSaleYet => 'لم تُطرح تذاكر هذه المباراة للبيع بعد.';

  @override
  String ticketAvailableCount(int count) {
    return 'متوفّر $count';
  }

  @override
  String get ticketNotOnSale => 'غير متاحة للبيع';

  @override
  String get ticketHowMany => 'كم تذكرة؟';

  @override
  String get ticketReserving => 'جارٍ الحجز…';

  @override
  String ticketReserveAmount(String amount) {
    return 'احجز بـ $amount';
  }

  @override
  String get ticketReservedForYou => 'محجوزة باسمك';

  @override
  String ticketHeldFor(String time) {
    return 'الحجز ساري لمدة $time';
  }

  @override
  String get ticketHoldExpired => 'انتهت مدة الحجز.';

  @override
  String get ticketStartingPayment => 'جارٍ بدء الدفع…';

  @override
  String get ticketPaymentStartedTitle => 'بدأت عملية الدفع';

  @override
  String get ticketPaymentStartedBody =>
      'ستظهر تذاكرك في محفظتك فور تأكيد الدفع.';

  @override
  String get walletAddToPhone => 'أضِف إلى محفظة الهاتف';

  @override
  String get walletPassUnavailable =>
      'بطاقات المحفظة غير متاحة بعد. تذكرتك تعمل من هذه الشاشة كالمعتاد.';

  @override
  String get appealsTitle => 'الإشراف والاعتراضات';

  @override
  String get appealsIntro =>
      'القرارات التي اتخذها المشرفون بشأن منشوراتك، وأي اعتراضات قدّمتها.';

  @override
  String get appealsEmpty =>
      'لا شيء هنا. لم تُتخذ أي قرارات إشرافية بشأن حسابك.';

  @override
  String get appealActionHide => 'أُخفي أحد منشوراتك';

  @override
  String get appealActionRemove => 'حُذف أحد منشوراتك';

  @override
  String get appealActionSuspend => 'تم إيقافك عن النشر';

  @override
  String get appealFileButton => 'اعترِض على هذا';

  @override
  String get appealFileTitle => 'الاعتراض على القرار';

  @override
  String get appealFileHint =>
      'اشرح لماذا تعتقد أن القرار كان خاطئًا. سيقرأ هذا أحد المشرفين.';

  @override
  String get appealSubmit => 'إرسال الاعتراض';

  @override
  String get appealStatusOpen => 'الاعتراض قيد المراجعة';

  @override
  String get appealStatusUpheld => 'تمت مراجعة الاعتراض — القرار قائم';

  @override
  String get appealStatusOverturned => 'قُبل الاعتراض — أُلغي القرار';

  @override
  String get appealYourWords => 'ما قلته';

  @override
  String get appealModeratorReply => 'رد المشرف';

  @override
  String get appealTooShort =>
      'اكتب المزيد قليلًا — يحتاج المشرف إلى معرفة وجهة نظرك.';

  @override
  String get ticketsMyTickets => 'تذاكري';

  @override
  String get ticketsWalletEmpty => 'لا توجد لديك تذاكر بعد.';

  @override
  String get ticketShowAtGate => 'اعرض هذا الرمز عند البوابة';

  @override
  String get ticketCodeRefreshes =>
      'يتجدّد هذا الرمز باستمرار — افتح التطبيق عند وصولك إلى الملعب.';

  @override
  String get membershipTitle => 'العضوية';

  @override
  String get membershipCurrentTier => 'خطتك الحالية';

  @override
  String get membershipChangeOrRenew => 'تغيير العضوية أو تجديدها';

  @override
  String get membershipErrorLoad => 'تعذّر تحميل العضوية.';

  @override
  String get membershipSignInToJoin => 'سجّل الدخول للانضمام.';

  @override
  String get membershipJoinForYear => 'اشترك لمدة سنة';

  @override
  String get membershipPaymentStarted =>
      'بدأت عملية الدفع. ستظهر بطاقتك فور اكتمالها.';

  @override
  String membershipValidUntil(String date) {
    return 'سارية حتى $date';
  }

  @override
  String membershipExpiryNotice(int days) {
    return 'تنتهي عضويتك خلال $days يومًا. التجديد الآن يضيف سنة إلى تاريخ الانتهاء، فلا تخسر شيئًا بالتجديد المبكر.';
  }

  @override
  String membershipBenefitPoints(String multiplier) {
    return '$multiplier نقاط على كل عملية';
  }

  @override
  String membershipBenefitShopDiscount(int percent) {
    return 'خصم $percent% في متجر النادي';
  }

  @override
  String membershipBenefitTicketPriority(int hours) {
    return 'التذاكر قبل $hours ساعة من البيع العام';
  }

  @override
  String get membershipBenefitSeasonTicket =>
      'اشتراك موسمي لكل مباراة على أرضنا';

  @override
  String get actionCancel => 'إلغاء';

  @override
  String get actionSend => 'إرسال';

  @override
  String get actionMore => 'المزيد';

  @override
  String get fansTab => 'الجمهور';

  @override
  String get postTitle => 'المنشور';

  @override
  String get postActionPost => 'انشر';

  @override
  String get postComposeTitle => 'قل رأيك';

  @override
  String get postComposeHint => 'ما الذي تريد قوله؟';

  @override
  String get postPosting => 'جارٍ النشر…';

  @override
  String get postModerationNotice =>
      'المنشورات تخضع للمراجعة. أي إساءة تُحذف وقد تُفقدك حقّ النشر.';

  @override
  String get postClubBadge => 'النادي';

  @override
  String get postAuthorSupporter => 'مشجّع';

  @override
  String get postActionLike => 'أعجبني';

  @override
  String get postActionUnlike => 'إلغاء الإعجاب';

  @override
  String get postActionReply => 'ردّ';

  @override
  String get postActionStopReplying => 'إلغاء الردّ';

  @override
  String postReplyingTo(String name) {
    return 'ردًّا على $name';
  }

  @override
  String get postCommentHint => 'أضف تعليقًا';

  @override
  String get postNoComments => 'لا توجد تعليقات بعد';

  @override
  String get postHiddenNotice => 'أخفى أحد المشرفين هذا المنشور.';

  @override
  String get postGone => 'لم يعد هذا المنشور موجودًا.';

  @override
  String get postErrorLoad => 'تعذّر تحميل هذا المنشور.';

  @override
  String get postFeedEmpty => 'لا شيء هنا بعد — كن أول من يقول شيئًا';

  @override
  String get postFeedNotOpenYet => 'ساحة المشجعين لم تُفتح بعد';

  @override
  String get postFeedOpensLater => 'ستُفتح عندما يصبح النادي جاهزًا.';

  @override
  String get postFeedErrorLoad => 'تعذّر تحميل ساحة المشجعين';

  @override
  String get postActionReport => 'إبلاغ';

  @override
  String get postActionBlock => 'حظر';

  @override
  String get postActionBlockSupporter => 'حظر هذا المشجّع';

  @override
  String postBlockConfirmTitle(String name) {
    return 'حظر $name؟';
  }

  @override
  String get postBlockConfirmBody => 'لن ترى منشوراته، ولن يرى منشوراتك.';

  @override
  String get postReportWhy => 'ما سبب الإبلاغ؟';

  @override
  String get postReportThanks => 'تم الإبلاغ. سيطّلع عليه أحد المشرفين.';

  @override
  String get postReportSpam => 'رسائل مزعجة';

  @override
  String get postReportAbuse => 'إساءة';

  @override
  String get postReportHate => 'خطاب كراهية';

  @override
  String get postReportHarassment => 'مضايقة';

  @override
  String get postReportViolence => 'عنف';

  @override
  String get postReportIllegal => 'أمر مخالف للقانون';

  @override
  String get postReportOther => 'سبب آخر';

  @override
  String get postTimeNow => 'الآن';

  @override
  String postTimeMinutes(int count) {
    return '$count د';
  }

  @override
  String postTimeHours(int count) {
    return '$count س';
  }

  @override
  String postTimeDays(int count) {
    return '$count ي';
  }

  @override
  String get pointsTitle => 'النقاط';

  @override
  String get pointsAndLeaderboard => 'النقاط ولوحة المتصدّرين';

  @override
  String get pointsYourPoints => 'نقاطك';

  @override
  String pointsRankOf(int rank, int total) {
    return 'ترتيبك $rank من $total';
  }

  @override
  String get pointsLeaderboard => 'لوحة المتصدّرين';

  @override
  String get pointsLeaderboardEmpty => 'لم يسجّل أحد نقاطًا بعد.';

  @override
  String get pointsHowEarned => 'كيف جمعت نقاطك';

  @override
  String pointsBalanceAfter(int balance) {
    return 'الرصيد بعدها: $balance';
  }

  @override
  String get pointsReasonPrediction => 'توقّع نتيجة مباراة';

  @override
  String get pointsReasonPoll => 'التصويت في استطلاع';

  @override
  String get pointsReasonCorrection => 'تعديل';

  @override
  String get lineupCaptainShort => 'ك';

  @override
  String get lineupCaptain => 'قائد الفريق';

  @override
  String get lineupPositionGoalkeeper => 'حارس مرمى';

  @override
  String get lineupPositionDefender => 'مدافع';

  @override
  String get lineupPositionMidfielder => 'لاعب وسط';

  @override
  String get lineupPositionForward => 'مهاجم';

  @override
  String lineupShirtNumber(int number) {
    return 'رقم $number';
  }

  @override
  String lineupFormation(String formation) {
    return 'الخطة $formation';
  }

  @override
  String get lineupsPending => 'تُعلن التشكيلة قبل المباراة بنحو ساعة';

  @override
  String lineupCameOn(int minute) {
    return 'دخل في الدقيقة $minute';
  }

  @override
  String lineupWentOff(int minute) {
    return 'استُبدل في الدقيقة $minute';
  }

  @override
  String lineupGoals(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count هدف',
      many: '$count هدفًا',
      few: '$count أهداف',
      two: 'هدفان',
      one: 'هدف واحد',
    );
    return '$_temp0';
  }

  @override
  String get resetPasswordPasteHint => 'يمكنك لصق الرابط كاملًا إن كان أسهل';

  @override
  String get socialContinueWithApple => 'الاستمرار باستخدام Apple';

  @override
  String get socialContinueWithGoogle => 'المتابعة باستخدام حساب Google';

  @override
  String get socialDividerOr => 'أو';

  @override
  String socialSignInNotInThisBuild(String provider) {
    return 'تسجيل الدخول باستخدام $provider غير متاح في هذا الإصدار من التطبيق بعد. يمكنك استخدام بريدك الإلكتروني بدلًا من ذلك.';
  }

  @override
  String socialSignInUnavailable(String provider) {
    return 'تسجيل الدخول باستخدام $provider غير متاح بعد. يمكنك استخدام بريدك الإلكتروني بدلًا من ذلك.';
  }

  @override
  String socialSignInInvalidToken(String provider) {
    return 'تعذّر التحقق من تسجيل دخولك باستخدام $provider. حاول مرة أخرى.';
  }

  @override
  String socialSignInEmailRequired(String provider) {
    return 'لم يشارك حسابك في $provider عنوان بريد إلكتروني، ونحتاج إليه لإنشاء حسابك. حاول مرة أخرى واسمح بمشاركته، أو أنشئ حسابًا باستخدام بريدك الإلكتروني.';
  }

  @override
  String get socialSignInAccountUnavailable =>
      'لا يمكن تسجيل الدخول إلى هذا الحساب. إذا كنت تعتقد أن هذا خطأ، فتواصل مع النادي.';

  @override
  String get socialSignInDifferentMethod =>
      'عنوان البريد الإلكتروني هذا مرتبط بطريقة تسجيل دخول أخرى. جرّب تلك الطريقة بدلًا من ذلك.';

  @override
  String socialSignInFailed(String provider) {
    return 'لم يكتمل تسجيل الدخول باستخدام $provider. حاول مرة أخرى.';
  }

  @override
  String socialSignInTryAgainShortly(String provider) {
    return 'تعذّر إكمال تسجيل الدخول باستخدام $provider الآن. حاول مرة أخرى بعد قليل.';
  }
}
