import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:intl/intl.dart' as intl;

import 'app_localizations_ar.dart';
import 'app_localizations_en.dart';
import 'app_localizations_he.dart';

// ignore_for_file: type=lint

/// Callers can lookup localized strings with an instance of AppLocalizations
/// returned by `AppLocalizations.of(context)`.
///
/// Applications need to include `AppLocalizations.delegate()` in their app's
/// `localizationDelegates` list, and the locales they support in the app's
/// `supportedLocales` list. For example:
///
/// ```dart
/// import 'l10n/app_localizations.dart';
///
/// return MaterialApp(
///   localizationsDelegates: AppLocalizations.localizationsDelegates,
///   supportedLocales: AppLocalizations.supportedLocales,
///   home: MyApplicationHome(),
/// );
/// ```
///
/// ## Update pubspec.yaml
///
/// Please make sure to update your pubspec.yaml to include the following
/// packages:
///
/// ```yaml
/// dependencies:
///   # Internationalization support.
///   flutter_localizations:
///     sdk: flutter
///   intl: any # Use the pinned version from flutter_localizations
///
///   # Rest of dependencies
/// ```
///
/// ## iOS Applications
///
/// iOS applications define key application metadata, including supported
/// locales, in an Info.plist file that is built into the application bundle.
/// To configure the locales supported by your app, you’ll need to edit this
/// file.
///
/// First, open your project’s ios/Runner.xcworkspace Xcode workspace file.
/// Then, in the Project Navigator, open the Info.plist file under the Runner
/// project’s Runner folder.
///
/// Next, select the Information Property List item, select Add Item from the
/// Editor menu, then select Localizations from the pop-up menu.
///
/// Select and expand the newly-created Localizations item then, for each
/// locale your application supports, add a new item and select the locale
/// you wish to add from the pop-up menu in the Value field. This list should
/// be consistent with the languages listed in the AppLocalizations.supportedLocales
/// property.
abstract class AppLocalizations {
  AppLocalizations(String locale)
    : localeName = intl.Intl.canonicalizedLocale(locale.toString());

  final String localeName;

  static AppLocalizations? of(BuildContext context) {
    return Localizations.of<AppLocalizations>(context, AppLocalizations);
  }

  static const LocalizationsDelegate<AppLocalizations> delegate =
      _AppLocalizationsDelegate();

  /// A list of this localizations delegate along with the default localizations
  /// delegates.
  ///
  /// Returns a list of localizations delegates containing this delegate along with
  /// GlobalMaterialLocalizations.delegate, GlobalCupertinoLocalizations.delegate,
  /// and GlobalWidgetsLocalizations.delegate.
  ///
  /// Additional delegates can be added by appending to this list in
  /// MaterialApp. This list does not have to be used at all if a custom list
  /// of delegates is preferred or required.
  static const List<LocalizationsDelegate<dynamic>> localizationsDelegates =
      <LocalizationsDelegate<dynamic>>[
        delegate,
        GlobalMaterialLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
      ];

  /// A list of this localizations delegate's supported locales.
  static const List<Locale> supportedLocales = <Locale>[
    Locale('ar'),
    Locale('en'),
    Locale('he'),
  ];

  /// The club name, shown as the app title
  ///
  /// In ar, this message translates to:
  /// **'بني سخنين'**
  String get appTitle;

  /// Title of the design system showcase screen
  ///
  /// In ar, this message translates to:
  /// **'نظام التصميم'**
  String get designSystemTitle;

  /// No description provided for @sectionColour.
  ///
  /// In ar, this message translates to:
  /// **'الألوان'**
  String get sectionColour;

  /// No description provided for @sectionTypography.
  ///
  /// In ar, this message translates to:
  /// **'الخطوط'**
  String get sectionTypography;

  /// No description provided for @sectionSpacing.
  ///
  /// In ar, this message translates to:
  /// **'المسافات'**
  String get sectionSpacing;

  /// No description provided for @sectionRadius.
  ///
  /// In ar, this message translates to:
  /// **'الاستدارة'**
  String get sectionRadius;

  /// No description provided for @sectionMotion.
  ///
  /// In ar, this message translates to:
  /// **'الحركة'**
  String get sectionMotion;

  /// No description provided for @sectionTouchTargets.
  ///
  /// In ar, this message translates to:
  /// **'مناطق اللمس'**
  String get sectionTouchTargets;

  /// No description provided for @sectionStates.
  ///
  /// In ar, this message translates to:
  /// **'الحالات'**
  String get sectionStates;

  /// No description provided for @sectionImagery.
  ///
  /// In ar, this message translates to:
  /// **'صور النادي'**
  String get sectionImagery;

  /// No description provided for @stateLoading.
  ///
  /// In ar, this message translates to:
  /// **'جارٍ التحميل'**
  String get stateLoading;

  /// No description provided for @stateEmpty.
  ///
  /// In ar, this message translates to:
  /// **'لا يوجد محتوى'**
  String get stateEmpty;

  /// No description provided for @stateError.
  ///
  /// In ar, this message translates to:
  /// **'حدث خطأ'**
  String get stateError;

  /// No description provided for @stateOffline.
  ///
  /// In ar, this message translates to:
  /// **'لا يوجد اتصال'**
  String get stateOffline;

  /// No description provided for @actionRetry.
  ///
  /// In ar, this message translates to:
  /// **'إعادة المحاولة'**
  String get actionRetry;

  /// No description provided for @themeLight.
  ///
  /// In ar, this message translates to:
  /// **'فاتح'**
  String get themeLight;

  /// No description provided for @themeDark.
  ///
  /// In ar, this message translates to:
  /// **'داكن'**
  String get themeDark;

  /// No description provided for @languageLabel.
  ///
  /// In ar, this message translates to:
  /// **'اللغة'**
  String get languageLabel;

  /// Note that minimum touch target is 48x48dp
  ///
  /// In ar, this message translates to:
  /// **'الحد الأدنى ٤٨×٤٨'**
  String get touchTargetNote;

  /// No description provided for @signInSubtitle.
  ///
  /// In ar, this message translates to:
  /// **'سجّل الدخول لمتابعة النادي'**
  String get signInSubtitle;

  /// No description provided for @fieldEmail.
  ///
  /// In ar, this message translates to:
  /// **'البريد الإلكتروني'**
  String get fieldEmail;

  /// No description provided for @fieldPassword.
  ///
  /// In ar, this message translates to:
  /// **'كلمة المرور'**
  String get fieldPassword;

  /// No description provided for @fieldDisplayName.
  ///
  /// In ar, this message translates to:
  /// **'الاسم المعروض'**
  String get fieldDisplayName;

  /// No description provided for @actionSignIn.
  ///
  /// In ar, this message translates to:
  /// **'تسجيل الدخول'**
  String get actionSignIn;

  /// No description provided for @actionContinueAsGuest.
  ///
  /// In ar, this message translates to:
  /// **'المتابعة كضيف'**
  String get actionContinueAsGuest;

  /// No description provided for @actionSignOut.
  ///
  /// In ar, this message translates to:
  /// **'تسجيل الخروج'**
  String get actionSignOut;

  /// No description provided for @actionCreateAccount.
  ///
  /// In ar, this message translates to:
  /// **'إنشاء حساب'**
  String get actionCreateAccount;

  /// No description provided for @actionBackToSignIn.
  ///
  /// In ar, this message translates to:
  /// **'العودة لتسجيل الدخول'**
  String get actionBackToSignIn;

  /// No description provided for @showPassword.
  ///
  /// In ar, this message translates to:
  /// **'إظهار كلمة المرور'**
  String get showPassword;

  /// No description provided for @hidePassword.
  ///
  /// In ar, this message translates to:
  /// **'إخفاء كلمة المرور'**
  String get hidePassword;

  /// No description provided for @errorEmailInvalid.
  ///
  /// In ar, this message translates to:
  /// **'أدخل بريدًا إلكترونيًا صحيحًا'**
  String get errorEmailInvalid;

  /// No description provided for @errorPasswordRequired.
  ///
  /// In ar, this message translates to:
  /// **'أدخل كلمة المرور'**
  String get errorPasswordRequired;

  /// No description provided for @errorPasswordTooShort.
  ///
  /// In ar, this message translates to:
  /// **'يجب أن تكون كلمة المرور ١٢ حرفًا على الأقل'**
  String get errorPasswordTooShort;

  /// No description provided for @passwordHint.
  ///
  /// In ar, this message translates to:
  /// **'١٢ حرفًا على الأقل. عبارة تتذكّرها أفضل من كلمة قصيرة معقّدة.'**
  String get passwordHint;

  /// No description provided for @checkYourEmailTitle.
  ///
  /// In ar, this message translates to:
  /// **'تحقّق من بريدك الإلكتروني'**
  String get checkYourEmailTitle;

  /// No description provided for @checkYourEmailBody.
  ///
  /// In ar, this message translates to:
  /// **'أرسلنا رابط تفعيل إلى {email}. افتح الرابط لتفعيل حسابك.'**
  String checkYourEmailBody(String email);

  /// No description provided for @homeSignedInTitle.
  ///
  /// In ar, this message translates to:
  /// **'تم تسجيل الدخول'**
  String get homeSignedInTitle;

  /// No description provided for @homeSignedInBody.
  ///
  /// In ar, this message translates to:
  /// **'حسابك متصل بالخادم. ستُضاف الأقسام تباعًا.'**
  String get homeSignedInBody;

  /// No description provided for @homeAccountId.
  ///
  /// In ar, this message translates to:
  /// **'معرّف الحساب'**
  String get homeAccountId;

  /// No description provided for @newsTab.
  ///
  /// In ar, this message translates to:
  /// **'الأخبار'**
  String get newsTab;

  /// No description provided for @newsEmpty.
  ///
  /// In ar, this message translates to:
  /// **'لا توجد أخبار بعد'**
  String get newsEmpty;

  /// No description provided for @notAvailableInYourLanguage.
  ///
  /// In ar, this message translates to:
  /// **'غير متوفر بلغتك'**
  String get notAvailableInYourLanguage;

  /// No description provided for @coachingStaff.
  ///
  /// In ar, this message translates to:
  /// **'الجهاز الفني'**
  String get coachingStaff;

  /// No description provided for @featured.
  ///
  /// In ar, this message translates to:
  /// **'مميّز'**
  String get featured;

  /// No description provided for @today.
  ///
  /// In ar, this message translates to:
  /// **'اليوم'**
  String get today;

  /// No description provided for @yesterday.
  ///
  /// In ar, this message translates to:
  /// **'أمس'**
  String get yesterday;

  /// No description provided for @daysAgo.
  ///
  /// In ar, this message translates to:
  /// **'قبل {count} أيام'**
  String daysAgo(int count);

  /// No description provided for @accountTab.
  ///
  /// In ar, this message translates to:
  /// **'حسابي'**
  String get accountTab;

  /// No description provided for @matchesTab.
  ///
  /// In ar, this message translates to:
  /// **'المباريات'**
  String get matchesTab;

  /// No description provided for @matchesEmpty.
  ///
  /// In ar, this message translates to:
  /// **'لا توجد مباريات'**
  String get matchesEmpty;

  /// No description provided for @nextMatch.
  ///
  /// In ar, this message translates to:
  /// **'المباراة القادمة'**
  String get nextMatch;

  /// No description provided for @matchLive.
  ///
  /// In ar, this message translates to:
  /// **'مباشر'**
  String get matchLive;

  /// No description provided for @kickOffNow.
  ///
  /// In ar, this message translates to:
  /// **'انطلقت المباراة'**
  String get kickOffNow;

  /// No description provided for @matchFullTime.
  ///
  /// In ar, this message translates to:
  /// **'نهاية المباراة'**
  String get matchFullTime;

  /// No description provided for @matchHalfTime.
  ///
  /// In ar, this message translates to:
  /// **'استراحة بين الشوطين'**
  String get matchHalfTime;

  /// No description provided for @matchPostponed.
  ///
  /// In ar, this message translates to:
  /// **'مباراة مؤجّلة'**
  String get matchPostponed;

  /// No description provided for @matchCancelled.
  ///
  /// In ar, this message translates to:
  /// **'مباراة ملغاة'**
  String get matchCancelled;

  /// No description provided for @sectionFixtures.
  ///
  /// In ar, this message translates to:
  /// **'المباريات القادمة'**
  String get sectionFixtures;

  /// No description provided for @sectionResults.
  ///
  /// In ar, this message translates to:
  /// **'النتائج'**
  String get sectionResults;

  /// No description provided for @unitDays.
  ///
  /// In ar, this message translates to:
  /// **'يوم'**
  String get unitDays;

  /// No description provided for @unitHours.
  ///
  /// In ar, this message translates to:
  /// **'ساعة'**
  String get unitHours;

  /// No description provided for @unitMinutes.
  ///
  /// In ar, this message translates to:
  /// **'دقيقة'**
  String get unitMinutes;

  /// No description provided for @unitSeconds.
  ///
  /// In ar, this message translates to:
  /// **'ثانية'**
  String get unitSeconds;

  /// No description provided for @squadTab.
  ///
  /// In ar, this message translates to:
  /// **'الفريق'**
  String get squadTab;

  /// No description provided for @squadEmpty.
  ///
  /// In ar, this message translates to:
  /// **'لا توجد بيانات الفريق'**
  String get squadEmpty;

  /// No description provided for @positionGoalkeepers.
  ///
  /// In ar, this message translates to:
  /// **'حراس المرمى'**
  String get positionGoalkeepers;

  /// No description provided for @positionDefenders.
  ///
  /// In ar, this message translates to:
  /// **'المدافعون'**
  String get positionDefenders;

  /// No description provided for @positionMidfielders.
  ///
  /// In ar, this message translates to:
  /// **'لاعبو الوسط'**
  String get positionMidfielders;

  /// No description provided for @positionForwards.
  ///
  /// In ar, this message translates to:
  /// **'المهاجمون'**
  String get positionForwards;

  /// No description provided for @statAppearances.
  ///
  /// In ar, this message translates to:
  /// **'مباريات'**
  String get statAppearances;

  /// No description provided for @statGoals.
  ///
  /// In ar, this message translates to:
  /// **'أهداف'**
  String get statGoals;

  /// No description provided for @statAssists.
  ///
  /// In ar, this message translates to:
  /// **'تمريرات حاسمة'**
  String get statAssists;

  /// No description provided for @factAge.
  ///
  /// In ar, this message translates to:
  /// **'العمر'**
  String get factAge;

  /// No description provided for @factHeight.
  ///
  /// In ar, this message translates to:
  /// **'الطول'**
  String get factHeight;

  /// No description provided for @factNationality.
  ///
  /// In ar, this message translates to:
  /// **'الجنسية'**
  String get factNationality;

  /// No description provided for @playerStatLine.
  ///
  /// In ar, this message translates to:
  /// **'{apps} مباراة · {goals} هدف · {assists} تمريرة'**
  String playerStatLine(int apps, int goals, int assists);

  /// No description provided for @standingsTitle.
  ///
  /// In ar, this message translates to:
  /// **'جدول الترتيب'**
  String get standingsTitle;

  /// No description provided for @standingsEmpty.
  ///
  /// In ar, this message translates to:
  /// **'لا يوجد جدول ترتيب'**
  String get standingsEmpty;

  /// No description provided for @tableTeam.
  ///
  /// In ar, this message translates to:
  /// **'الفريق'**
  String get tableTeam;

  /// No description provided for @tablePlayed.
  ///
  /// In ar, this message translates to:
  /// **'لعب'**
  String get tablePlayed;

  /// No description provided for @tableWon.
  ///
  /// In ar, this message translates to:
  /// **'فاز'**
  String get tableWon;

  /// No description provided for @tableDrawn.
  ///
  /// In ar, this message translates to:
  /// **'تعادل'**
  String get tableDrawn;

  /// No description provided for @tableLost.
  ///
  /// In ar, this message translates to:
  /// **'خسر'**
  String get tableLost;

  /// No description provided for @tableGoalDifference.
  ///
  /// In ar, this message translates to:
  /// **'الفارق'**
  String get tableGoalDifference;

  /// No description provided for @tablePoints.
  ///
  /// In ar, this message translates to:
  /// **'نقاط'**
  String get tablePoints;

  /// No description provided for @tableForm.
  ///
  /// In ar, this message translates to:
  /// **'آخر ٥'**
  String get tableForm;

  /// No description provided for @tablePlayedShort.
  ///
  /// In ar, this message translates to:
  /// **'ل'**
  String get tablePlayedShort;

  /// No description provided for @tableWonShort.
  ///
  /// In ar, this message translates to:
  /// **'ف'**
  String get tableWonShort;

  /// No description provided for @tableDrawnShort.
  ///
  /// In ar, this message translates to:
  /// **'ت'**
  String get tableDrawnShort;

  /// No description provided for @tableLostShort.
  ///
  /// In ar, this message translates to:
  /// **'خ'**
  String get tableLostShort;

  /// No description provided for @tableDiffShort.
  ///
  /// In ar, this message translates to:
  /// **'+/-'**
  String get tableDiffShort;

  /// No description provided for @tablePointsShort.
  ///
  /// In ar, this message translates to:
  /// **'نق'**
  String get tablePointsShort;

  /// No description provided for @newsLatest.
  ///
  /// In ar, this message translates to:
  /// **'آخر الأخبار'**
  String get newsLatest;

  /// No description provided for @tabTimeline.
  ///
  /// In ar, this message translates to:
  /// **'الأحداث'**
  String get tabTimeline;

  /// No description provided for @tabLineups.
  ///
  /// In ar, this message translates to:
  /// **'التشكيلة'**
  String get tabLineups;

  /// No description provided for @tabStats.
  ///
  /// In ar, this message translates to:
  /// **'إحصائيات'**
  String get tabStats;

  /// No description provided for @timelineEmpty.
  ///
  /// In ar, this message translates to:
  /// **'لا توجد أحداث مسجلة'**
  String get timelineEmpty;

  /// No description provided for @lineupStarting.
  ///
  /// In ar, this message translates to:
  /// **'التشكيلة الأساسية'**
  String get lineupStarting;

  /// No description provided for @lineupBench.
  ///
  /// In ar, this message translates to:
  /// **'البدلاء'**
  String get lineupBench;

  /// No description provided for @assistedBy.
  ///
  /// In ar, this message translates to:
  /// **'صناعة'**
  String get assistedBy;

  /// No description provided for @eventGoal.
  ///
  /// In ar, this message translates to:
  /// **'هدف'**
  String get eventGoal;

  /// No description provided for @eventOwnGoal.
  ///
  /// In ar, this message translates to:
  /// **'هدف عكسي'**
  String get eventOwnGoal;

  /// No description provided for @eventPenalty.
  ///
  /// In ar, this message translates to:
  /// **'ركلة جزاء'**
  String get eventPenalty;

  /// No description provided for @eventYellowCard.
  ///
  /// In ar, this message translates to:
  /// **'بطاقة صفراء'**
  String get eventYellowCard;

  /// No description provided for @eventRedCard.
  ///
  /// In ar, this message translates to:
  /// **'بطاقة حمراء'**
  String get eventRedCard;

  /// No description provided for @eventSubstitution.
  ///
  /// In ar, this message translates to:
  /// **'تبديل'**
  String get eventSubstitution;

  /// No description provided for @eventPenaltyMissed.
  ///
  /// In ar, this message translates to:
  /// **'ركلة جزاء ضائعة'**
  String get eventPenaltyMissed;

  /// No description provided for @eventVar.
  ///
  /// In ar, this message translates to:
  /// **'مراجعة الفيديو'**
  String get eventVar;

  /// No description provided for @eventPeriodStart.
  ///
  /// In ar, this message translates to:
  /// **'بداية الشوط'**
  String get eventPeriodStart;

  /// No description provided for @eventPeriodEnd.
  ///
  /// In ar, this message translates to:
  /// **'نهاية الشوط'**
  String get eventPeriodEnd;

  /// No description provided for @statPossession.
  ///
  /// In ar, this message translates to:
  /// **'الاستحواذ %'**
  String get statPossession;

  /// No description provided for @statShots.
  ///
  /// In ar, this message translates to:
  /// **'التسديدات'**
  String get statShots;

  /// No description provided for @statShotsOnTarget.
  ///
  /// In ar, this message translates to:
  /// **'على المرمى'**
  String get statShotsOnTarget;

  /// No description provided for @statCorners.
  ///
  /// In ar, this message translates to:
  /// **'الركنيات'**
  String get statCorners;

  /// No description provided for @statFouls.
  ///
  /// In ar, this message translates to:
  /// **'الأخطاء'**
  String get statFouls;

  /// No description provided for @statOffsides.
  ///
  /// In ar, this message translates to:
  /// **'تسلل'**
  String get statOffsides;

  /// No description provided for @notificationSettings.
  ///
  /// In ar, this message translates to:
  /// **'الإشعارات'**
  String get notificationSettings;

  /// No description provided for @notifyAboutSection.
  ///
  /// In ar, this message translates to:
  /// **'أعلمني عن'**
  String get notifyAboutSection;

  /// No description provided for @notifyNews.
  ///
  /// In ar, this message translates to:
  /// **'الأخبار'**
  String get notifyNews;

  /// No description provided for @notifyMatches.
  ///
  /// In ar, this message translates to:
  /// **'المباريات'**
  String get notifyMatches;

  /// No description provided for @notifyGoals.
  ///
  /// In ar, this message translates to:
  /// **'الأهداف'**
  String get notifyGoals;

  /// No description provided for @notifyTickets.
  ///
  /// In ar, this message translates to:
  /// **'التذاكر'**
  String get notifyTickets;

  /// No description provided for @notifyStore.
  ///
  /// In ar, this message translates to:
  /// **'المتجر'**
  String get notifyStore;

  /// No description provided for @notifyCommunity.
  ///
  /// In ar, this message translates to:
  /// **'المجتمع'**
  String get notifyCommunity;

  /// No description provided for @notifyFavouritePlayers.
  ///
  /// In ar, this message translates to:
  /// **'لاعبيّ المفضلون'**
  String get notifyFavouritePlayers;

  /// No description provided for @marketingSection.
  ///
  /// In ar, this message translates to:
  /// **'العروض التسويقية'**
  String get marketingSection;

  /// No description provided for @marketingExplanation.
  ///
  /// In ar, this message translates to:
  /// **'منفصلة عن إشعارات الخدمة. إيقافها لا يؤثر على تأكيدات التذاكر أو الطلبات.'**
  String get marketingExplanation;

  /// No description provided for @notifyMarketing.
  ///
  /// In ar, this message translates to:
  /// **'العروض والتخفيضات'**
  String get notifyMarketing;

  /// No description provided for @quietHoursSection.
  ///
  /// In ar, this message translates to:
  /// **'ساعات الهدوء'**
  String get quietHoursSection;

  /// No description provided for @quietHoursNone.
  ///
  /// In ar, this message translates to:
  /// **'غير مفعّلة'**
  String get quietHoursNone;

  /// No description provided for @quietHoursSet.
  ///
  /// In ar, this message translates to:
  /// **'من {start} إلى {end}'**
  String quietHoursSet(String start, String end);

  /// No description provided for @searchTitle.
  ///
  /// In ar, this message translates to:
  /// **'بحث'**
  String get searchTitle;

  /// No description provided for @searchHint.
  ///
  /// In ar, this message translates to:
  /// **'ابحث في الأخبار واللاعبين'**
  String get searchHint;

  /// No description provided for @searchPrompt.
  ///
  /// In ar, this message translates to:
  /// **'اكتب حرفين على الأقل للبحث'**
  String get searchPrompt;

  /// No description provided for @searchNoResults.
  ///
  /// In ar, this message translates to:
  /// **'لا نتائج لـ «{term}»'**
  String searchNoResults(String term);

  /// No description provided for @searchClear.
  ///
  /// In ar, this message translates to:
  /// **'مسح'**
  String get searchClear;

  /// No description provided for @follow.
  ///
  /// In ar, this message translates to:
  /// **'متابعة'**
  String get follow;

  /// No description provided for @following.
  ///
  /// In ar, this message translates to:
  /// **'تتم المتابعة'**
  String get following;

  /// No description provided for @followExplanation.
  ///
  /// In ar, this message translates to:
  /// **'سنعلمك عندما يسجّل، إذا كانت إشعارات «لاعبيّ المفضلون» مفعّلة.'**
  String get followExplanation;

  /// No description provided for @followedPlayers.
  ///
  /// In ar, this message translates to:
  /// **'لاعبيّ'**
  String get followedPlayers;

  /// No description provided for @noFollowedPlayers.
  ///
  /// In ar, this message translates to:
  /// **'لا تتابع أي لاعب بعد'**
  String get noFollowedPlayers;

  /// No description provided for @errorGeneric.
  ///
  /// In ar, this message translates to:
  /// **'حدث خطأ. حاول مرة أخرى.'**
  String get errorGeneric;

  /// No description provided for @errorOffline.
  ///
  /// In ar, this message translates to:
  /// **'لا يوجد اتصال. تحقق من الشبكة وحاول مرة أخرى.'**
  String get errorOffline;

  /// No description provided for @errorNotFound.
  ///
  /// In ar, this message translates to:
  /// **'لم يتم العثور على هذا المحتوى.'**
  String get errorNotFound;

  /// No description provided for @errorRateLimited.
  ///
  /// In ar, this message translates to:
  /// **'محاولات كثيرة. انتظر قليلاً ثم حاول مرة أخرى.'**
  String get errorRateLimited;

  /// No description provided for @errorForbidden.
  ///
  /// In ar, this message translates to:
  /// **'ليس لديك صلاحية لهذا الإجراء.'**
  String get errorForbidden;

  /// No description provided for @errorSessionEnded.
  ///
  /// In ar, this message translates to:
  /// **'انتهت الجلسة. يرجى تسجيل الدخول مرة أخرى.'**
  String get errorSessionEnded;

  /// No description provided for @forgotPasswordLink.
  ///
  /// In ar, this message translates to:
  /// **'نسيت كلمة المرور؟'**
  String get forgotPasswordLink;

  /// No description provided for @forgotPasswordTitle.
  ///
  /// In ar, this message translates to:
  /// **'إعادة تعيين كلمة المرور'**
  String get forgotPasswordTitle;

  /// No description provided for @forgotPasswordBody.
  ///
  /// In ar, this message translates to:
  /// **'سنرسل لك رابطًا بالبريد. يُستخدم مرة واحدة وينتهي خلال ساعة.'**
  String get forgotPasswordBody;

  /// No description provided for @forgotPasswordAction.
  ///
  /// In ar, this message translates to:
  /// **'أرسل الرابط'**
  String get forgotPasswordAction;

  /// No description provided for @forgotPasswordSent.
  ///
  /// In ar, this message translates to:
  /// **'إذا كان لهذا العنوان حساب، فالرابط في طريقه إليك. تفقّد بريدك.'**
  String get forgotPasswordSent;

  /// No description provided for @resetPasswordTitle.
  ///
  /// In ar, this message translates to:
  /// **'اختر كلمة مرور جديدة'**
  String get resetPasswordTitle;

  /// No description provided for @resetPasswordBody.
  ///
  /// In ar, this message translates to:
  /// **'سيتم تسجيل الخروج من جميع الأجهزة، بما فيها هذا الجهاز.'**
  String get resetPasswordBody;

  /// No description provided for @resetPasswordAction.
  ///
  /// In ar, this message translates to:
  /// **'تغيير كلمة المرور'**
  String get resetPasswordAction;

  /// No description provided for @resetPasswordDone.
  ///
  /// In ar, this message translates to:
  /// **'تم تغيير كلمة المرور. يُرجى تسجيل الدخول من جديد.'**
  String get resetPasswordDone;

  /// No description provided for @resetPasswordTokenLabel.
  ///
  /// In ar, this message translates to:
  /// **'الرمز من البريد'**
  String get resetPasswordTokenLabel;

  /// No description provided for @newPasswordLabel.
  ///
  /// In ar, this message translates to:
  /// **'كلمة المرور الجديدة'**
  String get newPasswordLabel;

  /// No description provided for @actionBuyTickets.
  ///
  /// In ar, this message translates to:
  /// **'شراء التذاكر'**
  String get actionBuyTickets;

  /// No description provided for @matchVersus.
  ///
  /// In ar, this message translates to:
  /// **'ضد'**
  String get matchVersus;

  /// No description provided for @pollMotm.
  ///
  /// In ar, this message translates to:
  /// **'رجل المباراة'**
  String get pollMotm;

  /// No description provided for @pollGeneric.
  ///
  /// In ar, this message translates to:
  /// **'استطلاع'**
  String get pollGeneric;

  /// No description provided for @actionVote.
  ///
  /// In ar, this message translates to:
  /// **'صوّت'**
  String get actionVote;

  /// No description provided for @pollThanks.
  ///
  /// In ar, this message translates to:
  /// **'شكرًا — تم تسجيل صوتك.'**
  String get pollThanks;

  /// No description provided for @pollClosed.
  ///
  /// In ar, this message translates to:
  /// **'انتهى التصويت.'**
  String get pollClosed;

  /// No description provided for @actionApply.
  ///
  /// In ar, this message translates to:
  /// **'تطبيق'**
  String get actionApply;

  /// No description provided for @actionDone.
  ///
  /// In ar, this message translates to:
  /// **'تم'**
  String get actionDone;

  /// No description provided for @actionOk.
  ///
  /// In ar, this message translates to:
  /// **'حسنًا'**
  String get actionOk;

  /// No description provided for @actionPay.
  ///
  /// In ar, this message translates to:
  /// **'ادفع'**
  String get actionPay;

  /// No description provided for @actionOneFewer.
  ///
  /// In ar, this message translates to:
  /// **'واحد أقل'**
  String get actionOneFewer;

  /// No description provided for @actionOneMore.
  ///
  /// In ar, this message translates to:
  /// **'واحد أكثر'**
  String get actionOneMore;

  /// No description provided for @statePleaseWait.
  ///
  /// In ar, this message translates to:
  /// **'يُرجى الانتظار…'**
  String get statePleaseWait;

  /// No description provided for @shopTitle.
  ///
  /// In ar, this message translates to:
  /// **'المتجر'**
  String get shopTitle;

  /// No description provided for @shopEmpty.
  ///
  /// In ar, this message translates to:
  /// **'لا توجد منتجات في المتجر بعد'**
  String get shopEmpty;

  /// No description provided for @shopErrorLoad.
  ///
  /// In ar, this message translates to:
  /// **'تعذّر تحميل المتجر.'**
  String get shopErrorLoad;

  /// No description provided for @shopErrorProduct.
  ///
  /// In ar, this message translates to:
  /// **'تعذّر تحميل هذا المنتج.'**
  String get shopErrorProduct;

  /// No description provided for @shopSoldOut.
  ///
  /// In ar, this message translates to:
  /// **'نفدت الكمية'**
  String get shopSoldOut;

  /// No description provided for @shopSizeLabel.
  ///
  /// In ar, this message translates to:
  /// **'المقاس'**
  String get shopSizeLabel;

  /// No description provided for @shopChooseSize.
  ///
  /// In ar, this message translates to:
  /// **'اختر المقاس'**
  String get shopChooseSize;

  /// No description provided for @shopAdding.
  ///
  /// In ar, this message translates to:
  /// **'جارٍ الإضافة…'**
  String get shopAdding;

  /// No description provided for @shopAddToBasket.
  ///
  /// In ar, this message translates to:
  /// **'أضف إلى السلة'**
  String get shopAddToBasket;

  /// No description provided for @shopAddedToBasket.
  ///
  /// In ar, this message translates to:
  /// **'تمت إضافة {size} إلى سلتك'**
  String shopAddedToBasket(String size);

  /// No description provided for @shopVariantSoldOut.
  ///
  /// In ar, this message translates to:
  /// **'{size} — نفدت الكمية'**
  String shopVariantSoldOut(String size);

  /// No description provided for @shopOnlyLeft.
  ///
  /// In ar, this message translates to:
  /// **'لم يتبقَّ سوى {count}'**
  String shopOnlyLeft(int count);

  /// No description provided for @shopCollectionNotice.
  ///
  /// In ar, this message translates to:
  /// **'تُستلم الطلبات من الملعب. لا يوجد توصيل.'**
  String get shopCollectionNotice;

  /// No description provided for @cartTitle.
  ///
  /// In ar, this message translates to:
  /// **'السلة'**
  String get cartTitle;

  /// No description provided for @cartWithCount.
  ///
  /// In ar, this message translates to:
  /// **'السلة ({count})'**
  String cartWithCount(int count);

  /// No description provided for @cartEmpty.
  ///
  /// In ar, this message translates to:
  /// **'سلتك فارغة'**
  String get cartEmpty;

  /// No description provided for @cartEmptyHint.
  ///
  /// In ar, this message translates to:
  /// **'كل ما تضيفه يُحفظ لك.'**
  String get cartEmptyHint;

  /// No description provided for @cartErrorLoad.
  ///
  /// In ar, this message translates to:
  /// **'تعذّر تحميل سلتك.'**
  String get cartErrorLoad;

  /// No description provided for @cartSubtotal.
  ///
  /// In ar, this message translates to:
  /// **'المجموع الفرعي'**
  String get cartSubtotal;

  /// No description provided for @cartDiscount.
  ///
  /// In ar, this message translates to:
  /// **'الخصم'**
  String get cartDiscount;

  /// No description provided for @cartDiscountWithCode.
  ///
  /// In ar, this message translates to:
  /// **'الخصم ({code})'**
  String cartDiscountWithCode(String code);

  /// No description provided for @cartTotal.
  ///
  /// In ar, this message translates to:
  /// **'الإجمالي'**
  String get cartTotal;

  /// No description provided for @fieldDiscountCode.
  ///
  /// In ar, this message translates to:
  /// **'رمز الخصم'**
  String get fieldDiscountCode;

  /// No description provided for @cartSignInToPay.
  ///
  /// In ar, this message translates to:
  /// **'سجّل الدخول لإتمام الدفع. ستبقى سلتك في انتظارك.'**
  String get cartSignInToPay;

  /// No description provided for @cartFixBasket.
  ///
  /// In ar, this message translates to:
  /// **'عدّل سلتك للمتابعة'**
  String get cartFixBasket;

  /// No description provided for @cartPayAmount.
  ///
  /// In ar, this message translates to:
  /// **'ادفع {amount}'**
  String cartPayAmount(String amount);

  /// No description provided for @cartCollectionNotice.
  ///
  /// In ar, this message translates to:
  /// **'تُستلم الطلبات من الملعب. سنُعلمك عندما يصبح طلبك جاهزًا.'**
  String get cartCollectionNotice;

  /// No description provided for @cartOrderPlaced.
  ///
  /// In ar, this message translates to:
  /// **'تم تأكيد الطلب'**
  String get cartOrderPlaced;

  /// No description provided for @cartQuoteReference.
  ///
  /// In ar, this message translates to:
  /// **'اذكر …{reference} عند الاستلام.'**
  String cartQuoteReference(String reference);

  /// No description provided for @ticketsTitle.
  ///
  /// In ar, this message translates to:
  /// **'التذاكر'**
  String get ticketsTitle;

  /// No description provided for @ticketsMatchTickets.
  ///
  /// In ar, this message translates to:
  /// **'تذاكر المباراة'**
  String get ticketsMatchTickets;

  /// No description provided for @ticketsNotOnSaleYet.
  ///
  /// In ar, this message translates to:
  /// **'لم تُطرح تذاكر هذه المباراة للبيع بعد.'**
  String get ticketsNotOnSaleYet;

  /// No description provided for @ticketAvailableCount.
  ///
  /// In ar, this message translates to:
  /// **'متوفّر {count}'**
  String ticketAvailableCount(int count);

  /// No description provided for @ticketNotOnSale.
  ///
  /// In ar, this message translates to:
  /// **'غير متاحة للبيع'**
  String get ticketNotOnSale;

  /// No description provided for @ticketHowMany.
  ///
  /// In ar, this message translates to:
  /// **'كم تذكرة؟'**
  String get ticketHowMany;

  /// No description provided for @ticketReserving.
  ///
  /// In ar, this message translates to:
  /// **'جارٍ الحجز…'**
  String get ticketReserving;

  /// No description provided for @ticketReserveAmount.
  ///
  /// In ar, this message translates to:
  /// **'احجز بـ {amount}'**
  String ticketReserveAmount(String amount);

  /// No description provided for @ticketReservedForYou.
  ///
  /// In ar, this message translates to:
  /// **'محجوزة باسمك'**
  String get ticketReservedForYou;

  /// No description provided for @ticketHeldFor.
  ///
  /// In ar, this message translates to:
  /// **'الحجز ساري لمدة {time}'**
  String ticketHeldFor(String time);

  /// No description provided for @ticketHoldExpired.
  ///
  /// In ar, this message translates to:
  /// **'انتهت مدة الحجز.'**
  String get ticketHoldExpired;

  /// No description provided for @ticketStartingPayment.
  ///
  /// In ar, this message translates to:
  /// **'جارٍ بدء الدفع…'**
  String get ticketStartingPayment;

  /// No description provided for @ticketPaymentStartedTitle.
  ///
  /// In ar, this message translates to:
  /// **'بدأت عملية الدفع'**
  String get ticketPaymentStartedTitle;

  /// No description provided for @ticketPaymentStartedBody.
  ///
  /// In ar, this message translates to:
  /// **'ستظهر تذاكرك في محفظتك فور تأكيد الدفع.'**
  String get ticketPaymentStartedBody;

  /// No description provided for @walletAddToPhone.
  ///
  /// In ar, this message translates to:
  /// **'أضِف إلى محفظة الهاتف'**
  String get walletAddToPhone;

  /// No description provided for @walletPassUnavailable.
  ///
  /// In ar, this message translates to:
  /// **'بطاقات المحفظة غير متاحة بعد. تذكرتك تعمل من هذه الشاشة كالمعتاد.'**
  String get walletPassUnavailable;

  /// No description provided for @appealsTitle.
  ///
  /// In ar, this message translates to:
  /// **'الإشراف والاعتراضات'**
  String get appealsTitle;

  /// No description provided for @appealsIntro.
  ///
  /// In ar, this message translates to:
  /// **'القرارات التي اتخذها المشرفون بشأن منشوراتك، وأي اعتراضات قدّمتها.'**
  String get appealsIntro;

  /// No description provided for @appealsEmpty.
  ///
  /// In ar, this message translates to:
  /// **'لا شيء هنا. لم تُتخذ أي قرارات إشرافية بشأن حسابك.'**
  String get appealsEmpty;

  /// No description provided for @appealActionHide.
  ///
  /// In ar, this message translates to:
  /// **'أُخفي أحد منشوراتك'**
  String get appealActionHide;

  /// No description provided for @appealActionRemove.
  ///
  /// In ar, this message translates to:
  /// **'حُذف أحد منشوراتك'**
  String get appealActionRemove;

  /// No description provided for @appealActionSuspend.
  ///
  /// In ar, this message translates to:
  /// **'تم إيقافك عن النشر'**
  String get appealActionSuspend;

  /// No description provided for @appealFileButton.
  ///
  /// In ar, this message translates to:
  /// **'اعترِض على هذا'**
  String get appealFileButton;

  /// No description provided for @appealFileTitle.
  ///
  /// In ar, this message translates to:
  /// **'الاعتراض على القرار'**
  String get appealFileTitle;

  /// No description provided for @appealFileHint.
  ///
  /// In ar, this message translates to:
  /// **'اشرح لماذا تعتقد أن القرار كان خاطئًا. سيقرأ هذا أحد المشرفين.'**
  String get appealFileHint;

  /// No description provided for @appealSubmit.
  ///
  /// In ar, this message translates to:
  /// **'إرسال الاعتراض'**
  String get appealSubmit;

  /// No description provided for @appealStatusOpen.
  ///
  /// In ar, this message translates to:
  /// **'الاعتراض قيد المراجعة'**
  String get appealStatusOpen;

  /// No description provided for @appealStatusUpheld.
  ///
  /// In ar, this message translates to:
  /// **'تمت مراجعة الاعتراض — القرار قائم'**
  String get appealStatusUpheld;

  /// No description provided for @appealStatusOverturned.
  ///
  /// In ar, this message translates to:
  /// **'قُبل الاعتراض — أُلغي القرار'**
  String get appealStatusOverturned;

  /// No description provided for @appealYourWords.
  ///
  /// In ar, this message translates to:
  /// **'ما قلته'**
  String get appealYourWords;

  /// No description provided for @appealModeratorReply.
  ///
  /// In ar, this message translates to:
  /// **'رد المشرف'**
  String get appealModeratorReply;

  /// No description provided for @appealTooShort.
  ///
  /// In ar, this message translates to:
  /// **'اكتب المزيد قليلًا — يحتاج المشرف إلى معرفة وجهة نظرك.'**
  String get appealTooShort;

  /// No description provided for @ticketsMyTickets.
  ///
  /// In ar, this message translates to:
  /// **'تذاكري'**
  String get ticketsMyTickets;

  /// No description provided for @ticketsWalletEmpty.
  ///
  /// In ar, this message translates to:
  /// **'لا توجد لديك تذاكر بعد.'**
  String get ticketsWalletEmpty;

  /// No description provided for @ticketShowAtGate.
  ///
  /// In ar, this message translates to:
  /// **'اعرض هذا الرمز عند البوابة'**
  String get ticketShowAtGate;

  /// No description provided for @ticketCodeRefreshes.
  ///
  /// In ar, this message translates to:
  /// **'يتجدّد هذا الرمز باستمرار — افتح التطبيق عند وصولك إلى الملعب.'**
  String get ticketCodeRefreshes;

  /// No description provided for @membershipTitle.
  ///
  /// In ar, this message translates to:
  /// **'العضوية'**
  String get membershipTitle;

  /// No description provided for @membershipChangeOrRenew.
  ///
  /// In ar, this message translates to:
  /// **'تغيير العضوية أو تجديدها'**
  String get membershipChangeOrRenew;

  /// No description provided for @membershipErrorLoad.
  ///
  /// In ar, this message translates to:
  /// **'تعذّر تحميل العضوية.'**
  String get membershipErrorLoad;

  /// No description provided for @membershipSignInToJoin.
  ///
  /// In ar, this message translates to:
  /// **'سجّل الدخول للانضمام.'**
  String get membershipSignInToJoin;

  /// No description provided for @membershipJoinForYear.
  ///
  /// In ar, this message translates to:
  /// **'اشترك لمدة سنة'**
  String get membershipJoinForYear;

  /// No description provided for @membershipPaymentStarted.
  ///
  /// In ar, this message translates to:
  /// **'بدأت عملية الدفع. ستظهر بطاقتك فور اكتمالها.'**
  String get membershipPaymentStarted;

  /// No description provided for @membershipValidUntil.
  ///
  /// In ar, this message translates to:
  /// **'سارية حتى {date}'**
  String membershipValidUntil(String date);

  /// No description provided for @membershipExpiryNotice.
  ///
  /// In ar, this message translates to:
  /// **'تنتهي عضويتك خلال {days} يومًا. التجديد الآن يضيف سنة إلى تاريخ الانتهاء، فلا تخسر شيئًا بالتجديد المبكر.'**
  String membershipExpiryNotice(int days);

  /// No description provided for @membershipBenefitPoints.
  ///
  /// In ar, this message translates to:
  /// **'{multiplier} نقاط على كل عملية'**
  String membershipBenefitPoints(String multiplier);

  /// No description provided for @membershipBenefitShopDiscount.
  ///
  /// In ar, this message translates to:
  /// **'خصم {percent}% في متجر النادي'**
  String membershipBenefitShopDiscount(int percent);

  /// No description provided for @membershipBenefitTicketPriority.
  ///
  /// In ar, this message translates to:
  /// **'التذاكر قبل {hours} ساعة من البيع العام'**
  String membershipBenefitTicketPriority(int hours);

  /// No description provided for @membershipBenefitSeasonTicket.
  ///
  /// In ar, this message translates to:
  /// **'اشتراك موسمي لكل مباراة على أرضنا'**
  String get membershipBenefitSeasonTicket;

  /// No description provided for @actionCancel.
  ///
  /// In ar, this message translates to:
  /// **'إلغاء'**
  String get actionCancel;

  /// No description provided for @actionSend.
  ///
  /// In ar, this message translates to:
  /// **'إرسال'**
  String get actionSend;

  /// No description provided for @actionMore.
  ///
  /// In ar, this message translates to:
  /// **'المزيد'**
  String get actionMore;

  /// No description provided for @fansTab.
  ///
  /// In ar, this message translates to:
  /// **'الجمهور'**
  String get fansTab;

  /// No description provided for @postTitle.
  ///
  /// In ar, this message translates to:
  /// **'المنشور'**
  String get postTitle;

  /// No description provided for @postActionPost.
  ///
  /// In ar, this message translates to:
  /// **'انشر'**
  String get postActionPost;

  /// No description provided for @postComposeTitle.
  ///
  /// In ar, this message translates to:
  /// **'قل رأيك'**
  String get postComposeTitle;

  /// No description provided for @postComposeHint.
  ///
  /// In ar, this message translates to:
  /// **'ما الذي تريد قوله؟'**
  String get postComposeHint;

  /// No description provided for @postPosting.
  ///
  /// In ar, this message translates to:
  /// **'جارٍ النشر…'**
  String get postPosting;

  /// No description provided for @postModerationNotice.
  ///
  /// In ar, this message translates to:
  /// **'المنشورات تخضع للمراجعة. أي إساءة تُحذف وقد تُفقدك حقّ النشر.'**
  String get postModerationNotice;

  /// No description provided for @postClubBadge.
  ///
  /// In ar, this message translates to:
  /// **'النادي'**
  String get postClubBadge;

  /// No description provided for @postAuthorSupporter.
  ///
  /// In ar, this message translates to:
  /// **'مشجّع'**
  String get postAuthorSupporter;

  /// No description provided for @postActionLike.
  ///
  /// In ar, this message translates to:
  /// **'أعجبني'**
  String get postActionLike;

  /// No description provided for @postActionUnlike.
  ///
  /// In ar, this message translates to:
  /// **'إلغاء الإعجاب'**
  String get postActionUnlike;

  /// No description provided for @postActionReply.
  ///
  /// In ar, this message translates to:
  /// **'ردّ'**
  String get postActionReply;

  /// No description provided for @postActionStopReplying.
  ///
  /// In ar, this message translates to:
  /// **'إلغاء الردّ'**
  String get postActionStopReplying;

  /// No description provided for @postReplyingTo.
  ///
  /// In ar, this message translates to:
  /// **'ردًّا على {name}'**
  String postReplyingTo(String name);

  /// No description provided for @postCommentHint.
  ///
  /// In ar, this message translates to:
  /// **'أضف تعليقًا'**
  String get postCommentHint;

  /// No description provided for @postNoComments.
  ///
  /// In ar, this message translates to:
  /// **'لا توجد تعليقات بعد'**
  String get postNoComments;

  /// No description provided for @postHiddenNotice.
  ///
  /// In ar, this message translates to:
  /// **'أخفى أحد المشرفين هذا المنشور.'**
  String get postHiddenNotice;

  /// No description provided for @postGone.
  ///
  /// In ar, this message translates to:
  /// **'لم يعد هذا المنشور موجودًا.'**
  String get postGone;

  /// No description provided for @postErrorLoad.
  ///
  /// In ar, this message translates to:
  /// **'تعذّر تحميل هذا المنشور.'**
  String get postErrorLoad;

  /// No description provided for @postFeedEmpty.
  ///
  /// In ar, this message translates to:
  /// **'لا شيء هنا بعد — كن أول من يقول شيئًا'**
  String get postFeedEmpty;

  /// No description provided for @postFeedNotOpenYet.
  ///
  /// In ar, this message translates to:
  /// **'ساحة المشجعين لم تُفتح بعد'**
  String get postFeedNotOpenYet;

  /// No description provided for @postFeedOpensLater.
  ///
  /// In ar, this message translates to:
  /// **'ستُفتح عندما يصبح النادي جاهزًا.'**
  String get postFeedOpensLater;

  /// No description provided for @postFeedErrorLoad.
  ///
  /// In ar, this message translates to:
  /// **'تعذّر تحميل ساحة المشجعين'**
  String get postFeedErrorLoad;

  /// No description provided for @postActionReport.
  ///
  /// In ar, this message translates to:
  /// **'إبلاغ'**
  String get postActionReport;

  /// No description provided for @postActionBlock.
  ///
  /// In ar, this message translates to:
  /// **'حظر'**
  String get postActionBlock;

  /// No description provided for @postActionBlockSupporter.
  ///
  /// In ar, this message translates to:
  /// **'حظر هذا المشجّع'**
  String get postActionBlockSupporter;

  /// No description provided for @postBlockConfirmTitle.
  ///
  /// In ar, this message translates to:
  /// **'حظر {name}؟'**
  String postBlockConfirmTitle(String name);

  /// No description provided for @postBlockConfirmBody.
  ///
  /// In ar, this message translates to:
  /// **'لن ترى منشوراته، ولن يرى منشوراتك.'**
  String get postBlockConfirmBody;

  /// No description provided for @postReportWhy.
  ///
  /// In ar, this message translates to:
  /// **'ما سبب الإبلاغ؟'**
  String get postReportWhy;

  /// No description provided for @postReportThanks.
  ///
  /// In ar, this message translates to:
  /// **'تم الإبلاغ. سيطّلع عليه أحد المشرفين.'**
  String get postReportThanks;

  /// No description provided for @postReportSpam.
  ///
  /// In ar, this message translates to:
  /// **'رسائل مزعجة'**
  String get postReportSpam;

  /// No description provided for @postReportAbuse.
  ///
  /// In ar, this message translates to:
  /// **'إساءة'**
  String get postReportAbuse;

  /// No description provided for @postReportHate.
  ///
  /// In ar, this message translates to:
  /// **'خطاب كراهية'**
  String get postReportHate;

  /// No description provided for @postReportHarassment.
  ///
  /// In ar, this message translates to:
  /// **'مضايقة'**
  String get postReportHarassment;

  /// No description provided for @postReportViolence.
  ///
  /// In ar, this message translates to:
  /// **'عنف'**
  String get postReportViolence;

  /// No description provided for @postReportIllegal.
  ///
  /// In ar, this message translates to:
  /// **'أمر مخالف للقانون'**
  String get postReportIllegal;

  /// No description provided for @postReportOther.
  ///
  /// In ar, this message translates to:
  /// **'سبب آخر'**
  String get postReportOther;

  /// No description provided for @postTimeNow.
  ///
  /// In ar, this message translates to:
  /// **'الآن'**
  String get postTimeNow;

  /// No description provided for @postTimeMinutes.
  ///
  /// In ar, this message translates to:
  /// **'{count} د'**
  String postTimeMinutes(int count);

  /// No description provided for @postTimeHours.
  ///
  /// In ar, this message translates to:
  /// **'{count} س'**
  String postTimeHours(int count);

  /// No description provided for @postTimeDays.
  ///
  /// In ar, this message translates to:
  /// **'{count} ي'**
  String postTimeDays(int count);

  /// No description provided for @pointsTitle.
  ///
  /// In ar, this message translates to:
  /// **'النقاط'**
  String get pointsTitle;

  /// No description provided for @pointsAndLeaderboard.
  ///
  /// In ar, this message translates to:
  /// **'النقاط ولوحة المتصدّرين'**
  String get pointsAndLeaderboard;

  /// No description provided for @pointsYourPoints.
  ///
  /// In ar, this message translates to:
  /// **'نقاطك'**
  String get pointsYourPoints;

  /// No description provided for @pointsRankOf.
  ///
  /// In ar, this message translates to:
  /// **'ترتيبك {rank} من {total}'**
  String pointsRankOf(int rank, int total);

  /// No description provided for @pointsLeaderboard.
  ///
  /// In ar, this message translates to:
  /// **'لوحة المتصدّرين'**
  String get pointsLeaderboard;

  /// No description provided for @pointsLeaderboardEmpty.
  ///
  /// In ar, this message translates to:
  /// **'لم يسجّل أحد نقاطًا بعد.'**
  String get pointsLeaderboardEmpty;

  /// No description provided for @pointsHowEarned.
  ///
  /// In ar, this message translates to:
  /// **'كيف جمعت نقاطك'**
  String get pointsHowEarned;

  /// No description provided for @pointsBalanceAfter.
  ///
  /// In ar, this message translates to:
  /// **'الرصيد بعدها: {balance}'**
  String pointsBalanceAfter(int balance);

  /// No description provided for @pointsReasonPrediction.
  ///
  /// In ar, this message translates to:
  /// **'توقّع نتيجة مباراة'**
  String get pointsReasonPrediction;

  /// No description provided for @pointsReasonPoll.
  ///
  /// In ar, this message translates to:
  /// **'التصويت في استطلاع'**
  String get pointsReasonPoll;

  /// No description provided for @pointsReasonCorrection.
  ///
  /// In ar, this message translates to:
  /// **'تعديل'**
  String get pointsReasonCorrection;

  /// No description provided for @lineupCaptainShort.
  ///
  /// In ar, this message translates to:
  /// **'ك'**
  String get lineupCaptainShort;

  /// No description provided for @resetPasswordPasteHint.
  ///
  /// In ar, this message translates to:
  /// **'يمكنك لصق الرابط كاملًا إن كان أسهل'**
  String get resetPasswordPasteHint;
}

class _AppLocalizationsDelegate
    extends LocalizationsDelegate<AppLocalizations> {
  const _AppLocalizationsDelegate();

  @override
  Future<AppLocalizations> load(Locale locale) {
    return SynchronousFuture<AppLocalizations>(lookupAppLocalizations(locale));
  }

  @override
  bool isSupported(Locale locale) =>
      <String>['ar', 'en', 'he'].contains(locale.languageCode);

  @override
  bool shouldReload(_AppLocalizationsDelegate old) => false;
}

AppLocalizations lookupAppLocalizations(Locale locale) {
  // Lookup logic when only language code is specified.
  switch (locale.languageCode) {
    case 'ar':
      return AppLocalizationsAr();
    case 'en':
      return AppLocalizationsEn();
    case 'he':
      return AppLocalizationsHe();
  }

  throw FlutterError(
    'AppLocalizations.delegate failed to load unsupported locale "$locale". This is likely '
    'an issue with the localizations generation tool. Please file an issue '
    'on GitHub with a reproducible sample app and the gen-l10n configuration '
    'that was used.',
  );
}
