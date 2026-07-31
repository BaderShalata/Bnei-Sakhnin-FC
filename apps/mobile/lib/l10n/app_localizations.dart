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
