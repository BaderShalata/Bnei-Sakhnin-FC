// ignore_for_file: deprecated_member_use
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

  /// Design system showcase section title for the Floodlight & Tifo visual world's primitives (lit red field, seat rows, scoreboard figures, tifo card mosaic)
  ///
  /// In ar, this message translates to:
  /// **'الكشافات والتيفو'**
  String get sectionWorld;

  /// Design system showcase button that replays the tifo card mosaic turning over to reveal the club's horse
  ///
  /// In ar, this message translates to:
  /// **'اقلب البطاقات'**
  String get showcaseTurnCards;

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

  /// No description provided for @homeTab.
  ///
  /// In ar, this message translates to:
  /// **'الرئيسية'**
  String get homeTab;

  /// No description provided for @fixturesTab.
  ///
  /// In ar, this message translates to:
  /// **'المباريات'**
  String get fixturesTab;

  /// The name of the club's video section (Bnei Sakhnin TV): the bottom-bar tab and the title of the video screen. A name, written in Latin letters in every language.
  ///
  /// In ar, this message translates to:
  /// **'BSTV'**
  String get videosTab;

  /// The video section (BSTV) when the club has published no videos yet, shown under the club's horse.
  ///
  /// In ar, this message translates to:
  /// **'لا توجد فيديوهات بعد'**
  String get videosEmpty;

  /// The About the club page: its row in the More sheet and the title of the page, as the club website titles its About page.
  ///
  /// In ar, this message translates to:
  /// **'عن النادي'**
  String get aboutClubTitle;

  /// Shown briefly at the bottom of the About page when a document or a season record could not be opened in the in-app browser. Says what happened and what to do.
  ///
  /// In ar, this message translates to:
  /// **'تعذّر فتح الرابط. حاول مرة أخرى.'**
  String get aboutLinkFailed;

  /// The video player's play button, as a tooltip and a screen reader say it.
  ///
  /// In ar, this message translates to:
  /// **'تشغيل'**
  String get videoPlay;

  /// The video player's pause button, as a tooltip and a screen reader say it.
  ///
  /// In ar, this message translates to:
  /// **'إيقاف مؤقت'**
  String get videoPause;

  /// The video player's button once a video has finished: plays it again from the start.
  ///
  /// In ar, this message translates to:
  /// **'إعادة التشغيل'**
  String get videoReplay;

  /// The video player's scrubber (the slider that moves through the video), as a screen reader names it.
  ///
  /// In ar, this message translates to:
  /// **'موضع التشغيل'**
  String get videoSeek;

  /// Announced to screen readers while a video is loading, or waiting for more of it to arrive.
  ///
  /// In ar, this message translates to:
  /// **'جارٍ تحميل الفيديو'**
  String get videoLoading;

  /// Shown in place of a video that failed to load or stalled, above a Try again button. Says what happened and what to do.
  ///
  /// In ar, this message translates to:
  /// **'تعذّر تشغيل الفيديو الآن. تحقّق من اتصالك ثم أعد المحاولة.'**
  String get videoPlaybackError;

  /// Shown in place of a YouTube video that cannot play at all: YouTube says it was removed or made private, or its owner does not allow it to play inside other apps. There is no Try again button, because trying again would not help.
  ///
  /// In ar, this message translates to:
  /// **'هذا الفيديو غير متاح للمشاهدة.'**
  String get videoUnavailable;

  /// A number of hours in a video's length, as a screen reader says it; on screen the length shows as 1:05:30. Standalone, so the dual is ساعتان. Digits stay Western.
  ///
  /// In ar, this message translates to:
  /// **'{count, plural, =1{ساعة واحدة} =2{ساعتان} few{{count} ساعات} many{{count} ساعة} other{{count} ساعة}}'**
  String videoHours(int count);

  /// A number of minutes in a video's length, as a screen reader says it; on screen it shows as 10:35. Standalone, so the dual is دقيقتان. Digits stay Western.
  ///
  /// In ar, this message translates to:
  /// **'{count, plural, =1{دقيقة واحدة} =2{دقيقتان} few{{count} دقائق} many{{count} دقيقة} other{{count} دقيقة}}'**
  String videoMinutes(int count);

  /// A number of seconds in a video's length, as a screen reader says it. Standalone, so the dual is ثانيتان. Digits stay Western.
  ///
  /// In ar, this message translates to:
  /// **'{count, plural, =1{ثانية واحدة} =2{ثانيتان} few{{count} ثوانٍ} many{{count} ثانية} other{{count} ثانية}}'**
  String videoSeconds(int count);

  /// Joins the two units of a spoken video length: '10 minutes, 35 seconds'. Built from videoHours, videoMinutes and videoSeconds, two at most. In Arabic the و attaches to the second unit.
  ///
  /// In ar, this message translates to:
  /// **'{first} و{second}'**
  String videoDurationPair(String first, String second);

  /// Where playback has got to, as a screen reader says the scrubber's value: '1 minute, 5 seconds of 10 minutes, 35 seconds'.
  ///
  /// In ar, this message translates to:
  /// **'{elapsed} من {total}'**
  String videoPositionOf(String elapsed, String total);

  /// No description provided for @moreTab.
  ///
  /// In ar, this message translates to:
  /// **'المزيد'**
  String get moreTab;

  /// No description provided for @moreClose.
  ///
  /// In ar, this message translates to:
  /// **'إغلاق'**
  String get moreClose;

  /// No description provided for @settingsTitle.
  ///
  /// In ar, this message translates to:
  /// **'الإعدادات'**
  String get settingsTitle;

  /// Settings: the language choice that follows the phone's own language. The language it comes to is shown beneath it, in that language's own script.
  ///
  /// In ar, this message translates to:
  /// **'لغة الجهاز'**
  String get settingsLanguageDevice;

  /// Settings: heading of the light or dark choice.
  ///
  /// In ar, this message translates to:
  /// **'المظهر'**
  String get settingsAppearance;

  /// Settings: follow the phone's own light or dark setting.
  ///
  /// In ar, this message translates to:
  /// **'حسب الجهاز'**
  String get settingsThemeSystem;

  /// Settings: shown to a guest under Notifications. Notification choices are kept on an account, so a guest has none to change.
  ///
  /// In ar, this message translates to:
  /// **'سجّل الدخول لاختيار إشعاراتك'**
  String get settingsNotificationsSignIn;

  /// No description provided for @fanPageTitle.
  ///
  /// In ar, this message translates to:
  /// **'صفحة الجمهور'**
  String get fanPageTitle;

  /// No description provided for @sakhninJuniorTitle.
  ///
  /// In ar, this message translates to:
  /// **'سخنين جونيور'**
  String get sakhninJuniorTitle;

  /// No description provided for @sakhninJuniorNotOpenYet.
  ///
  /// In ar, this message translates to:
  /// **'صفحة سخنين جونيور لم تُفتح بعد'**
  String get sakhninJuniorNotOpenYet;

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

  /// How long ago a story was published, from two days back (today and yesterday have their own keys). Plural, so Arabic agrees with the number: يومين, 3–10 أيام, 11–99 يومًا. Digits stay Western.
  ///
  /// In ar, this message translates to:
  /// **'{count, plural, =1{قبل يوم} =2{قبل يومين} few{قبل {count} أيام} many{قبل {count} يومًا} other{قبل {count} يوم}}'**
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

  /// The unit after a points balance, as in "1250 points"; shown beside a scoreboard figure.
  ///
  /// In ar, this message translates to:
  /// **'نقطة'**
  String get unitPoints;

  /// What a screen reader says for the next-match countdown, instead of reading out its figures. time is built from countdownDays, countdownHours and countdownMinutes — two of them at most, joined with countdownPair — or countdownUnderAMinute. English: 'Kick-off in 3 days, 4 hours'.
  ///
  /// In ar, this message translates to:
  /// **'تنطلق المباراة بعد {time}'**
  String countdownKickoffIn(String time);

  /// A number of days in the spoken countdown, as it reads after countdownKickoffIn's 'in' (in Arabic after بعد, so the dual is يومين). Digits stay Western.
  ///
  /// In ar, this message translates to:
  /// **'{count, plural, =1{يوم واحد} =2{يومين} few{{count} أيام} many{{count} يومًا} other{{count} يوم}}'**
  String countdownDays(int count);

  /// A number of hours in the spoken countdown, as it reads after 'in'. Digits stay Western.
  ///
  /// In ar, this message translates to:
  /// **'{count, plural, =1{ساعة واحدة} =2{ساعتين} few{{count} ساعات} many{{count} ساعة} other{{count} ساعة}}'**
  String countdownHours(int count);

  /// A number of minutes in the spoken countdown, as it reads after 'in'. Digits stay Western.
  ///
  /// In ar, this message translates to:
  /// **'{count, plural, =1{دقيقة واحدة} =2{دقيقتين} few{{count} دقائق} many{{count} دقيقة} other{{count} دقيقة}}'**
  String countdownMinutes(int count);

  /// The spoken countdown in the last minute before kick-off, as it reads after 'in'.
  ///
  /// In ar, this message translates to:
  /// **'أقل من دقيقة'**
  String get countdownUnderAMinute;

  /// Joins the two units of the spoken countdown: '3 days, 4 hours'. In Arabic the و attaches to the second unit.
  ///
  /// In ar, this message translates to:
  /// **'{first} و{second}'**
  String countdownPair(String first, String second);

  /// Button on the next-match scoreboard that opens the match's own screen: timeline, lineups and statistics.
  ///
  /// In ar, this message translates to:
  /// **'تفاصيل المباراة'**
  String get actionMatchDetails;

  /// What a screen reader says for the minute of a match in progress, which shows on screen as 67'.
  ///
  /// In ar, this message translates to:
  /// **'الدقيقة {minute}'**
  String matchLiveMinute(int minute);

  /// A scoreline as a screen reader says it, always the home team first.
  ///
  /// In ar, this message translates to:
  /// **'{home} {homeScore}، {away} {awayScore}'**
  String scorelineSemantics(
    String home,
    int homeScore,
    String away,
    int awayScore,
  );

  /// A win in the club's recent-form strip, as a screen reader says it. On screen the strip shows tableWonShort.
  ///
  /// In ar, this message translates to:
  /// **'فوز'**
  String get resultWin;

  /// A draw in the club's recent-form strip, as a screen reader says it.
  ///
  /// In ar, this message translates to:
  /// **'تعادل'**
  String get resultDraw;

  /// A defeat in the club's recent-form strip, as a screen reader says it.
  ///
  /// In ar, this message translates to:
  /// **'خسارة'**
  String get resultLoss;

  /// One row of the league table as a screen reader says it, in place of reading the grid cell by cell. difference is signed: +4, -2, 0.
  ///
  /// In ar, this message translates to:
  /// **'{position}. {team}. النقاط {points}. لعب {played}، فاز {won}، تعادل {drawn}، خسر {lost}، فارق الأهداف {difference}.'**
  String standingsRowSemantics(
    int position,
    String team,
    int points,
    int played,
    int won,
    int drawn,
    int lost,
    String difference,
  );

  /// The first-team players page: its row in the More sheet and its title. The club website's name for the same page (sakhninfc.com/players), so a supporter finds it under the name they know.
  ///
  /// In ar, this message translates to:
  /// **'الفريق الأول'**
  String get squadTab;

  /// No description provided for @squadEmpty.
  ///
  /// In ar, this message translates to:
  /// **'لا توجد بيانات الفريق'**
  String get squadEmpty;

  /// A heading over the goalkeepers on the first-team page. The four headings are the club website's own, so the two pages read alike.
  ///
  /// In ar, this message translates to:
  /// **'حراس المرمى'**
  String get positionGoalkeepers;

  /// No description provided for @positionDefenders.
  ///
  /// In ar, this message translates to:
  /// **'الدفاع'**
  String get positionDefenders;

  /// No description provided for @positionMidfielders.
  ///
  /// In ar, this message translates to:
  /// **'الوسط'**
  String get positionMidfielders;

  /// No description provided for @positionForwards.
  ///
  /// In ar, this message translates to:
  /// **'الهجوم'**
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

  /// A player's height in centimetres; the figure stays in Western numerals.
  ///
  /// In ar, this message translates to:
  /// **'{cm} سم'**
  String playerHeightCm(int cm);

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
  /// **'آخر 5'**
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

  /// No description provided for @statYellowCards.
  ///
  /// In ar, this message translates to:
  /// **'البطاقات الصفراء'**
  String get statYellowCards;

  /// No description provided for @statRedCards.
  ///
  /// In ar, this message translates to:
  /// **'البطاقات الحمراء'**
  String get statRedCards;

  /// The first segment at the top of the Fixtures section: the next match and the upcoming matches. Short: it shares a segmented control with matchesSegmentResults and matchesSegmentStandings.
  ///
  /// In ar, this message translates to:
  /// **'المباريات'**
  String get matchesSegmentFixtures;

  /// The third segment at the top of the Fixtures section, which shows the league table in place.
  ///
  /// In ar, this message translates to:
  /// **'الترتيب'**
  String get matchesSegmentStandings;

  /// The middle segment at the top of the Fixtures section: the club's finished matches, the latest first. Short: it shares a segmented control with matchesSegmentFixtures and matchesSegmentStandings.
  ///
  /// In ar, this message translates to:
  /// **'النتائج'**
  String get matchesSegmentResults;

  /// Shown on the Results segment when the club has not finished a match yet this season.
  ///
  /// In ar, this message translates to:
  /// **'لا توجد نتائج بعد'**
  String get resultsEmpty;

  /// A league round on a fixture card, after the competition's name: 'Round 14'.
  ///
  /// In ar, this message translates to:
  /// **'الجولة {number}'**
  String matchRound(int number);

  /// A cup round named by how many teams are left in it, after the competition's name: 'Round of 32'.
  ///
  /// In ar, this message translates to:
  /// **'دور الـ{number}'**
  String matchRoundOf(int number);

  /// A cup's round of the last sixteen teams, after the competition's name. Its own message because some languages give it its own name (Hebrew: 'שמינית הגמר').
  ///
  /// In ar, this message translates to:
  /// **'دور الـ16'**
  String get matchRoundOfSixteen;

  /// A cup's quarter-final round, after the competition's name.
  ///
  /// In ar, this message translates to:
  /// **'ربع النهائي'**
  String get matchQuarterFinal;

  /// A cup's semi-final round, after the competition's name.
  ///
  /// In ar, this message translates to:
  /// **'نصف النهائي'**
  String get matchSemiFinal;

  /// A cup's final, after the competition's name.
  ///
  /// In ar, this message translates to:
  /// **'النهائي'**
  String get matchFinal;

  /// The league's top-six group after the season splits, after the competition's name — the name supporters use for it.
  ///
  /// In ar, this message translates to:
  /// **'البلاي أوف العلوي'**
  String get matchChampionshipRound;

  /// The league's bottom group after the season splits, after the competition's name — the name supporters use for it.
  ///
  /// In ar, this message translates to:
  /// **'البلاي أوف السفلي'**
  String get matchRelegationRound;

  /// The heading of the box under the league table that lists the points the league took from teams.
  ///
  /// In ar, this message translates to:
  /// **'ملاحظات الجدول'**
  String get standingsNotes;

  /// A footnote under the league table for a team the league took points from. The table's points already count the deduction. A screen reader also hears it on that team's row.
  ///
  /// In ar, this message translates to:
  /// **'{team}: {points, plural, =1{خُصمت نقطة واحدة} =2{خُصمت نقطتان} few{خُصمت {points} نقاط} many{خُصمت {points} نقطة} other{خُصمت {points} نقطة}}'**
  String standingsDeduction(String team, int points);

  /// The title of one match's own screen.
  ///
  /// In ar, this message translates to:
  /// **'تفاصيل المباراة'**
  String get matchDetailsTitle;

  /// The first segment on a match's screen: the timeline of the match and the lineups.
  ///
  /// In ar, this message translates to:
  /// **'نظرة عامة'**
  String get tabOverview;

  /// The third segment on a match's screen: every event of the match as a list.
  ///
  /// In ar, this message translates to:
  /// **'الأحداث'**
  String get tabEvents;

  /// The marker at the top of a match's timeline, beside the minute 0'.
  ///
  /// In ar, this message translates to:
  /// **'صافرة البداية'**
  String get timelineKickOff;

  /// No description provided for @statsEmpty.
  ///
  /// In ar, this message translates to:
  /// **'لا توجد إحصائيات مسجلة'**
  String get statsEmpty;

  /// Column head in the league table over goals for and against, shown as 31–12.
  ///
  /// In ar, this message translates to:
  /// **'الأهداف'**
  String get tableGoals;

  /// A short tag at the end of an event row for a yellow or a red card.
  ///
  /// In ar, this message translates to:
  /// **'بطاقة'**
  String get eventTagCard;

  /// A short tag at the end of an event row for a substitution.
  ///
  /// In ar, this message translates to:
  /// **'تبديل'**
  String get eventTagSub;

  /// A short tag at the end of an event row for a video review.
  ///
  /// In ar, this message translates to:
  /// **'الفار'**
  String get eventTagVar;

  /// A substitution as a screen reader says it: the player coming on, then the player going off.
  ///
  /// In ar, this message translates to:
  /// **'دخول {on} بدلًا من {off}'**
  String substitutionSemantics(String on, String off);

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

  /// The size of one line in the bag, under the product's name.
  ///
  /// In ar, this message translates to:
  /// **'المقاس: {size}'**
  String cartLineSize(String size);

  /// Tooltip of the bag's minus button when one is left: pressing it takes the line out of the bag.
  ///
  /// In ar, this message translates to:
  /// **'إزالة من السلة'**
  String get cartRemoveItem;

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

  /// A tag on the membership tier the supporter already holds.
  ///
  /// In ar, this message translates to:
  /// **'خطتك الحالية'**
  String get membershipCurrentTier;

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

  /// Said by a screen reader after a starter's name when they wear the armband.
  ///
  /// In ar, this message translates to:
  /// **'قائد الفريق'**
  String get lineupCaptain;

  /// One player's position, beside their name on the bench and to a screen reader on the pitch.
  ///
  /// In ar, this message translates to:
  /// **'حارس مرمى'**
  String get lineupPositionGoalkeeper;

  /// One player's position, beside their name on the bench and to a screen reader on the pitch.
  ///
  /// In ar, this message translates to:
  /// **'مدافع'**
  String get lineupPositionDefender;

  /// One player's position, beside their name on the bench and to a screen reader on the pitch.
  ///
  /// In ar, this message translates to:
  /// **'لاعب وسط'**
  String get lineupPositionMidfielder;

  /// One player's position, beside their name on the bench and to a screen reader on the pitch.
  ///
  /// In ar, this message translates to:
  /// **'مهاجم'**
  String get lineupPositionForward;

  /// A player's shirt number as a screen reader says it, before their name.
  ///
  /// In ar, this message translates to:
  /// **'رقم {number}'**
  String lineupShirtNumber(int number);

  /// A team's shape on the lineup pitch, as a screen reader says it: 'Formation 4-2-3-1'.
  ///
  /// In ar, this message translates to:
  /// **'الخطة {formation}'**
  String lineupFormation(String formation);

  /// The lineups view before a team's lineup is known. Lineups are published about an hour before kick-off.
  ///
  /// In ar, this message translates to:
  /// **'تُعلن التشكيلة قبل المباراة بنحو ساعة'**
  String get lineupsPending;

  /// A substitute who came on, as a screen reader says it after the player's name. The badge on screen shows only an arrow and the minute.
  ///
  /// In ar, this message translates to:
  /// **'دخل في الدقيقة {minute}'**
  String lineupCameOn(int minute);

  /// A starter who was replaced, as a screen reader says it after the player's name.
  ///
  /// In ar, this message translates to:
  /// **'استُبدل في الدقيقة {minute}'**
  String lineupWentOff(int minute);

  /// How many goals a player scored in the match, as a screen reader says it after the player's name. On screen each goal is a ball.
  ///
  /// In ar, this message translates to:
  /// **'{count, plural, =1{هدف واحد} =2{هدفان} few{{count} أهداف} many{{count} هدفًا} other{{count} هدف}}'**
  String lineupGoals(int count);

  /// No description provided for @resetPasswordPasteHint.
  ///
  /// In ar, this message translates to:
  /// **'يمكنك لصق الرابط كاملًا إن كان أسهل'**
  String get resetPasswordPasteHint;

  /// Sign in with Apple button title. Apple allows only its own titles, so each language uses Apple's own wording for 'Continue with Apple' (from Apple's localized Sign in with Apple JS buttons). 'Apple' is never translated or transliterated.
  ///
  /// In ar, this message translates to:
  /// **'الاستمرار باستخدام Apple'**
  String get socialContinueWithApple;

  /// Sign in with Google button title, in Google's own wording for 'Continue with Google' (from Google's localized branding guidelines). 'Google' is never translated or transliterated.
  ///
  /// In ar, this message translates to:
  /// **'المتابعة باستخدام حساب Google'**
  String get socialContinueWithGoogle;

  /// Short word on the divider between the email form and the Apple and Google buttons
  ///
  /// In ar, this message translates to:
  /// **'أو'**
  String get socialDividerOr;

  /// Shown when a social button is tapped in a build compiled without the Firebase settings. provider is 'Apple' or 'Google'.
  ///
  /// In ar, this message translates to:
  /// **'تسجيل الدخول باستخدام {provider} غير متاح في هذا الإصدار من التطبيق بعد. يمكنك استخدام بريدك الإلكتروني بدلًا من ذلك.'**
  String socialSignInNotInThisBuild(String provider);

  /// Shown when the server or the provider is not set up for social sign-in yet. Not a fault, and retrying will not help. provider is 'Apple' or 'Google'.
  ///
  /// In ar, this message translates to:
  /// **'تسجيل الدخول باستخدام {provider} غير متاح بعد. يمكنك استخدام بريدك الإلكتروني بدلًا من ذلك.'**
  String socialSignInUnavailable(String provider);

  /// Shown when the server could not verify the sign-in. provider is 'Apple' or 'Google'.
  ///
  /// In ar, this message translates to:
  /// **'تعذّر التحقق من تسجيل دخولك باستخدام {provider}. حاول مرة أخرى.'**
  String socialSignInInvalidToken(String provider);

  /// Shown when a new account would have no email address because the provider shared none. Any address the provider relays is fine; it is not asking for a personal one. provider is 'Apple' or 'Google'.
  ///
  /// In ar, this message translates to:
  /// **'لم يشارك حسابك في {provider} عنوان بريد إلكتروني، ونحتاج إليه لإنشاء حسابك. حاول مرة أخرى واسمح بمشاركته، أو أنشئ حسابًا باستخدام بريدك الإلكتروني.'**
  String socialSignInEmailRequired(String provider);

  /// Shown when the account exists but may not sign in (suspended or deleted). Deliberately says no more than that.
  ///
  /// In ar, this message translates to:
  /// **'لا يمكن تسجيل الدخول إلى هذا الحساب. إذا كنت تعتقد أن هذا خطأ، فتواصل مع النادي.'**
  String get socialSignInAccountUnavailable;

  /// Shown when the email address is already used with the other provider
  ///
  /// In ar, this message translates to:
  /// **'عنوان البريد الإلكتروني هذا مرتبط بطريقة تسجيل دخول أخرى. جرّب تلك الطريقة بدلًا من ذلك.'**
  String get socialSignInDifferentMethod;

  /// Any other social sign-in failure. provider is 'Apple' or 'Google'.
  ///
  /// In ar, this message translates to:
  /// **'لم يكتمل تسجيل الدخول باستخدام {provider}. حاول مرة أخرى.'**
  String socialSignInFailed(String provider);

  /// Shown when the server could not reach the provider for a moment (a temporary outage, not missing configuration). Retrying shortly should work. provider is 'Apple' or 'Google'.
  ///
  /// In ar, this message translates to:
  /// **'تعذّر إكمال تسجيل الدخول باستخدام {provider} الآن. حاول مرة أخرى بعد قليل.'**
  String socialSignInTryAgainShortly(String provider);

  /// The club admin section: only accounts with staff permissions see it.
  ///
  /// In ar, this message translates to:
  /// **'إدارة النادي'**
  String get adminTitle;

  /// No description provided for @adminSubtitle.
  ///
  /// In ar, this message translates to:
  /// **'أدِر ما يراه المشجعون في التطبيق.'**
  String get adminSubtitle;

  /// No description provided for @adminNews.
  ///
  /// In ar, this message translates to:
  /// **'الأخبار'**
  String get adminNews;

  /// No description provided for @adminNewsSubtitle.
  ///
  /// In ar, this message translates to:
  /// **'اكتب المقالات وعدّلها وانشرها'**
  String get adminNewsSubtitle;

  /// No description provided for @adminShop.
  ///
  /// In ar, this message translates to:
  /// **'المتجر'**
  String get adminShop;

  /// No description provided for @adminShopSubtitle.
  ///
  /// In ar, this message translates to:
  /// **'المنتجات والصور والمقاسات والمخزون'**
  String get adminShopSubtitle;

  /// No description provided for @adminVideos.
  ///
  /// In ar, this message translates to:
  /// **'BSTV'**
  String get adminVideos;

  /// No description provided for @adminVideosSubtitle.
  ///
  /// In ar, this message translates to:
  /// **'أضف فيديوهات النادي وانشرها'**
  String get adminVideosSubtitle;

  /// No description provided for @adminMoreOnWeb.
  ///
  /// In ar, this message translates to:
  /// **'تُدار المباريات والتذاكر والاستطلاعات والإشراف من لوحة الإدارة على الويب.'**
  String get adminMoreOnWeb;

  /// No description provided for @adminNewArticle.
  ///
  /// In ar, this message translates to:
  /// **'مقال جديد'**
  String get adminNewArticle;

  /// No description provided for @adminEditArticle.
  ///
  /// In ar, this message translates to:
  /// **'تعديل المقال'**
  String get adminEditArticle;

  /// No description provided for @adminNewProduct.
  ///
  /// In ar, this message translates to:
  /// **'منتج جديد'**
  String get adminNewProduct;

  /// No description provided for @adminEditProduct.
  ///
  /// In ar, this message translates to:
  /// **'تعديل المنتج'**
  String get adminEditProduct;

  /// No description provided for @adminNewVideo.
  ///
  /// In ar, this message translates to:
  /// **'فيديو جديد'**
  String get adminNewVideo;

  /// No description provided for @adminEditVideo.
  ///
  /// In ar, this message translates to:
  /// **'تعديل الفيديو'**
  String get adminEditVideo;

  /// No description provided for @adminStatusDraft.
  ///
  /// In ar, this message translates to:
  /// **'مسودة'**
  String get adminStatusDraft;

  /// No description provided for @adminStatusScheduled.
  ///
  /// In ar, this message translates to:
  /// **'مجدول'**
  String get adminStatusScheduled;

  /// No description provided for @adminStatusPublished.
  ///
  /// In ar, this message translates to:
  /// **'منشور'**
  String get adminStatusPublished;

  /// No description provided for @adminStatusArchived.
  ///
  /// In ar, this message translates to:
  /// **'مؤرشف'**
  String get adminStatusArchived;

  /// No description provided for @adminStatusOnSale.
  ///
  /// In ar, this message translates to:
  /// **'معروض للبيع'**
  String get adminStatusOnSale;

  /// No description provided for @adminLanguageArabic.
  ///
  /// In ar, this message translates to:
  /// **'العربية'**
  String get adminLanguageArabic;

  /// No description provided for @adminLanguageHebrew.
  ///
  /// In ar, this message translates to:
  /// **'العبرية'**
  String get adminLanguageHebrew;

  /// No description provided for @adminLanguageEnglish.
  ///
  /// In ar, this message translates to:
  /// **'الإنجليزية'**
  String get adminLanguageEnglish;

  /// No description provided for @adminFieldTitle.
  ///
  /// In ar, this message translates to:
  /// **'العنوان'**
  String get adminFieldTitle;

  /// No description provided for @adminFieldSummary.
  ///
  /// In ar, this message translates to:
  /// **'الملخص (اختياري)'**
  String get adminFieldSummary;

  /// No description provided for @adminFieldBody.
  ///
  /// In ar, this message translates to:
  /// **'نص المقال'**
  String get adminFieldBody;

  /// No description provided for @adminFieldName.
  ///
  /// In ar, this message translates to:
  /// **'الاسم'**
  String get adminFieldName;

  /// No description provided for @adminFieldDescription.
  ///
  /// In ar, this message translates to:
  /// **'الوصف (اختياري)'**
  String get adminFieldDescription;

  /// No description provided for @adminFieldCategory.
  ///
  /// In ar, this message translates to:
  /// **'التصنيف'**
  String get adminFieldCategory;

  /// No description provided for @adminNoCategory.
  ///
  /// In ar, this message translates to:
  /// **'بدون تصنيف'**
  String get adminNoCategory;

  /// No description provided for @adminFieldFeatured.
  ///
  /// In ar, this message translates to:
  /// **'مميّز'**
  String get adminFieldFeatured;

  /// No description provided for @adminFeaturedArticleHint.
  ///
  /// In ar, this message translates to:
  /// **'يظهر بحجم أكبر في أعلى الأخبار'**
  String get adminFeaturedArticleHint;

  /// No description provided for @adminFeaturedVideoHint.
  ///
  /// In ar, this message translates to:
  /// **'يظهر أولاً في BSTV'**
  String get adminFeaturedVideoHint;

  /// No description provided for @adminFieldPrice.
  ///
  /// In ar, this message translates to:
  /// **'السعر (₪)'**
  String get adminFieldPrice;

  /// No description provided for @adminFieldVideoUrl.
  ///
  /// In ar, this message translates to:
  /// **'رابط الفيديو'**
  String get adminFieldVideoUrl;

  /// No description provided for @adminVideoUrlHint.
  ///
  /// In ar, this message translates to:
  /// **'رابط https://‎ لملف MP4 أو لبث HLS ‏(.m3u8)'**
  String get adminVideoUrlHint;

  /// No description provided for @adminFieldDuration.
  ///
  /// In ar, this message translates to:
  /// **'المدة (دقائق:ثوانٍ)'**
  String get adminFieldDuration;

  /// No description provided for @adminDurationHint.
  ///
  /// In ar, this message translates to:
  /// **'اتركه فارغاً لقراءته من الفيديو'**
  String get adminDurationHint;

  /// No description provided for @adminTitlesSection.
  ///
  /// In ar, this message translates to:
  /// **'العناوين والنصوص'**
  String get adminTitlesSection;

  /// No description provided for @adminTitlesHint.
  ///
  /// In ar, this message translates to:
  /// **'املأ لغة واحدة على الأقل. يرى المشجع لغته إن وُجدت، وإلا فالعربية.'**
  String get adminTitlesHint;

  /// No description provided for @adminPhoto.
  ///
  /// In ar, this message translates to:
  /// **'الصورة'**
  String get adminPhoto;

  /// No description provided for @adminCoverPhoto.
  ///
  /// In ar, this message translates to:
  /// **'صورة الغلاف'**
  String get adminCoverPhoto;

  /// No description provided for @adminThumbnail.
  ///
  /// In ar, this message translates to:
  /// **'الصورة المصغّرة'**
  String get adminThumbnail;

  /// No description provided for @adminChoosePhoto.
  ///
  /// In ar, this message translates to:
  /// **'اختر من المعرض'**
  String get adminChoosePhoto;

  /// No description provided for @adminTakePhoto.
  ///
  /// In ar, this message translates to:
  /// **'التقط صورة'**
  String get adminTakePhoto;

  /// No description provided for @adminRemovePhoto.
  ///
  /// In ar, this message translates to:
  /// **'إزالة الصورة'**
  String get adminRemovePhoto;

  /// No description provided for @adminPhotoDescription.
  ///
  /// In ar, this message translates to:
  /// **'صف الصورة (لقارئات الشاشة)'**
  String get adminPhotoDescription;

  /// No description provided for @adminPhotoDescriptionHint.
  ///
  /// In ar, this message translates to:
  /// **'إن تُرك فارغاً، يُستخدم العنوان'**
  String get adminPhotoDescriptionHint;

  /// No description provided for @adminPhotoUploading.
  ///
  /// In ar, this message translates to:
  /// **'جارٍ رفع الصورة…'**
  String get adminPhotoUploading;

  /// No description provided for @adminPhotoNeedsDescription.
  ///
  /// In ar, this message translates to:
  /// **'أضف عنواناً أو صف الصورة قبل اختيارها.'**
  String get adminPhotoNeedsDescription;

  /// No description provided for @adminPhotoUnsupported.
  ///
  /// In ar, this message translates to:
  /// **'صيغة الصورة غير مدعومة. استخدم JPEG أو PNG أو WebP.'**
  String get adminPhotoUnsupported;

  /// No description provided for @adminPhotoTooLarge.
  ///
  /// In ar, this message translates to:
  /// **'يجب أن يكون حجم الصورة أقل من 8 ميغابايت.'**
  String get adminPhotoTooLarge;

  /// No description provided for @adminPhotoUploadFailed.
  ///
  /// In ar, this message translates to:
  /// **'لم تُرفع الصورة. حاول مرة أخرى.'**
  String get adminPhotoUploadFailed;

  /// No description provided for @adminPhotoNoAccess.
  ///
  /// In ar, this message translates to:
  /// **'هذا الحساب لا يملك صلاحية رفع الصور.'**
  String get adminPhotoNoAccess;

  /// No description provided for @adminSave.
  ///
  /// In ar, this message translates to:
  /// **'حفظ'**
  String get adminSave;

  /// No description provided for @adminSaved.
  ///
  /// In ar, this message translates to:
  /// **'تم الحفظ'**
  String get adminSaved;

  /// No description provided for @adminPublish.
  ///
  /// In ar, this message translates to:
  /// **'نشر'**
  String get adminPublish;

  /// No description provided for @adminPublishedNow.
  ///
  /// In ar, this message translates to:
  /// **'تم النشر — أصبح ظاهراً للمشجعين'**
  String get adminPublishedNow;

  /// No description provided for @adminUnpublish.
  ///
  /// In ar, this message translates to:
  /// **'إلغاء النشر'**
  String get adminUnpublish;

  /// No description provided for @adminArchive.
  ///
  /// In ar, this message translates to:
  /// **'أرشفة'**
  String get adminArchive;

  /// No description provided for @adminDelete.
  ///
  /// In ar, this message translates to:
  /// **'حذف'**
  String get adminDelete;

  /// No description provided for @adminPutOnSale.
  ///
  /// In ar, this message translates to:
  /// **'اعرضه للبيع'**
  String get adminPutOnSale;

  /// No description provided for @adminMoveToDraft.
  ///
  /// In ar, this message translates to:
  /// **'إعادة إلى المسودة'**
  String get adminMoveToDraft;

  /// No description provided for @adminCancel.
  ///
  /// In ar, this message translates to:
  /// **'إلغاء'**
  String get adminCancel;

  /// No description provided for @adminDeleteVideoTitle.
  ///
  /// In ar, this message translates to:
  /// **'حذف هذا الفيديو؟'**
  String get adminDeleteVideoTitle;

  /// No description provided for @adminDeleteVideoBody.
  ///
  /// In ar, this message translates to:
  /// **'سيختفي من التطبيق ولا يمكن استعادته.'**
  String get adminDeleteVideoBody;

  /// No description provided for @adminDiscardTitle.
  ///
  /// In ar, this message translates to:
  /// **'تجاهل التغييرات؟'**
  String get adminDiscardTitle;

  /// No description provided for @adminDiscardBody.
  ///
  /// In ar, this message translates to:
  /// **'لم تُحفظ تغييراتك.'**
  String get adminDiscardBody;

  /// No description provided for @adminDiscard.
  ///
  /// In ar, this message translates to:
  /// **'تجاهل'**
  String get adminDiscard;

  /// No description provided for @adminKeepEditing.
  ///
  /// In ar, this message translates to:
  /// **'متابعة التعديل'**
  String get adminKeepEditing;

  /// No description provided for @adminStatusLabel.
  ///
  /// In ar, this message translates to:
  /// **'الحالة: {status}'**
  String adminStatusLabel(String status);

  /// No description provided for @adminNeedOneLanguage.
  ///
  /// In ar, this message translates to:
  /// **'املأ العنوان والنص بلغة واحدة على الأقل.'**
  String get adminNeedOneLanguage;

  /// No description provided for @adminLanguageIncomplete.
  ///
  /// In ar, this message translates to:
  /// **'{language}: املأ العنوان والنص معاً، أو اتركهما فارغين.'**
  String adminLanguageIncomplete(String language);

  /// No description provided for @adminNeedVideoTitle.
  ///
  /// In ar, this message translates to:
  /// **'أضف عنواناً بلغة واحدة على الأقل.'**
  String get adminNeedVideoTitle;

  /// No description provided for @adminLanguageNeedsTitle.
  ///
  /// In ar, this message translates to:
  /// **'{language}: أضف عنواناً أو امسح الوصف.'**
  String adminLanguageNeedsTitle(String language);

  /// No description provided for @adminNeedArabicName.
  ///
  /// In ar, this message translates to:
  /// **'الاسم بالعربية مطلوب.'**
  String get adminNeedArabicName;

  /// No description provided for @adminInvalidPrice.
  ///
  /// In ar, this message translates to:
  /// **'أدخل السعر بالشيكل، مثلاً 249 أو 249.90.'**
  String get adminInvalidPrice;

  /// No description provided for @adminInvalidVideoUrl.
  ///
  /// In ar, this message translates to:
  /// **'يجب أن يبدأ رابط الفيديو بـ https://'**
  String get adminInvalidVideoUrl;

  /// No description provided for @adminInvalidDuration.
  ///
  /// In ar, this message translates to:
  /// **'أدخل المدة بصيغة دقائق:ثوانٍ، مثلاً 4:35.'**
  String get adminInvalidDuration;

  /// No description provided for @adminDurationUndetected.
  ///
  /// In ar, this message translates to:
  /// **'تعذّرت قراءة مدة الفيديو. تحقق من الرابط أو أدخل المدة بصيغة دقائق:ثوانٍ.'**
  String get adminDurationUndetected;

  /// No description provided for @adminCheckingVideo.
  ///
  /// In ar, this message translates to:
  /// **'جارٍ قراءة الفيديو…'**
  String get adminCheckingVideo;

  /// No description provided for @adminInvalidQuantity.
  ///
  /// In ar, this message translates to:
  /// **'أدخل عدداً صحيحاً، مثلاً 12 أو ‎-3.'**
  String get adminInvalidQuantity;

  /// No description provided for @adminNeedSku.
  ///
  /// In ar, this message translates to:
  /// **'رمز المخزون مطلوب.'**
  String get adminNeedSku;

  /// No description provided for @adminSizes.
  ///
  /// In ar, this message translates to:
  /// **'المقاسات والمخزون'**
  String get adminSizes;

  /// No description provided for @adminNoSizes.
  ///
  /// In ar, this message translates to:
  /// **'لا توجد مقاسات بعد. أضف مقاساً قبل عرض المنتج للبيع.'**
  String get adminNoSizes;

  /// No description provided for @adminSaveProductFirst.
  ///
  /// In ar, this message translates to:
  /// **'احفظ المنتج أولاً، ثم أضف مقاساته.'**
  String get adminSaveProductFirst;

  /// No description provided for @adminAddSize.
  ///
  /// In ar, this message translates to:
  /// **'إضافة مقاس'**
  String get adminAddSize;

  /// No description provided for @adminEditSize.
  ///
  /// In ar, this message translates to:
  /// **'تعديل المقاس'**
  String get adminEditSize;

  /// No description provided for @adminFieldSize.
  ///
  /// In ar, this message translates to:
  /// **'المقاس (مثلاً M أو 42؛ فارغ لمقاس واحد)'**
  String get adminFieldSize;

  /// No description provided for @adminOneSize.
  ///
  /// In ar, this message translates to:
  /// **'مقاس واحد'**
  String get adminOneSize;

  /// No description provided for @adminFieldSku.
  ///
  /// In ar, this message translates to:
  /// **'رمز المخزون'**
  String get adminFieldSku;

  /// No description provided for @adminFieldOpeningStock.
  ///
  /// In ar, this message translates to:
  /// **'المخزون الأوّلي'**
  String get adminFieldOpeningStock;

  /// No description provided for @adminSizeOnSale.
  ///
  /// In ar, this message translates to:
  /// **'متاح للشراء'**
  String get adminSizeOnSale;

  /// No description provided for @adminVariantLine.
  ///
  /// In ar, this message translates to:
  /// **'{price} · {available} متاح · {reserved} محجوز'**
  String adminVariantLine(String price, int available, int reserved);

  /// No description provided for @adminProductLine.
  ///
  /// In ar, this message translates to:
  /// **'{price} · {available} متاح'**
  String adminProductLine(String price, int available);

  /// No description provided for @adminSoldOut.
  ///
  /// In ar, this message translates to:
  /// **'نفد'**
  String get adminSoldOut;

  /// No description provided for @adminLowStock.
  ///
  /// In ar, this message translates to:
  /// **'مخزون منخفض'**
  String get adminLowStock;

  /// No description provided for @adminMoveStock.
  ///
  /// In ar, this message translates to:
  /// **'تحديث المخزون'**
  String get adminMoveStock;

  /// No description provided for @adminStockReason.
  ///
  /// In ar, this message translates to:
  /// **'السبب'**
  String get adminStockReason;

  /// No description provided for @adminStockReceived.
  ///
  /// In ar, this message translates to:
  /// **'استلام بضاعة'**
  String get adminStockReceived;

  /// No description provided for @adminStockAdjustment.
  ///
  /// In ar, this message translates to:
  /// **'جرد / تصحيح'**
  String get adminStockAdjustment;

  /// No description provided for @adminStockReturned.
  ///
  /// In ar, this message translates to:
  /// **'مُرتجع'**
  String get adminStockReturned;

  /// No description provided for @adminStockChange.
  ///
  /// In ar, this message translates to:
  /// **'التغيير (‎+12 إضافة، ‎-3 خصم)'**
  String get adminStockChange;

  /// No description provided for @adminStockNote.
  ///
  /// In ar, this message translates to:
  /// **'ملاحظة (اختياري)'**
  String get adminStockNote;

  /// No description provided for @adminOnHand.
  ///
  /// In ar, this message translates to:
  /// **'في المخزن: {count}'**
  String adminOnHand(int count);

  /// No description provided for @adminEmptyNews.
  ///
  /// In ar, this message translates to:
  /// **'لا توجد مقالات بعد. اضغط + لكتابة أول مقال.'**
  String get adminEmptyNews;

  /// No description provided for @adminEmptyShop.
  ///
  /// In ar, this message translates to:
  /// **'لا توجد منتجات بعد. اضغط + لإضافة أول منتج.'**
  String get adminEmptyShop;

  /// No description provided for @adminEmptyVideos.
  ///
  /// In ar, this message translates to:
  /// **'لا توجد فيديوهات بعد. اضغط + لإضافة أول فيديو.'**
  String get adminEmptyVideos;

  /// No description provided for @adminUntitled.
  ///
  /// In ar, this message translates to:
  /// **'بدون عنوان'**
  String get adminUntitled;

  /// No description provided for @adminLanguageNeedsName.
  ///
  /// In ar, this message translates to:
  /// **'{language}: أضف اسماً أو امسح الوصف.'**
  String adminLanguageNeedsName(String language);

  /// No description provided for @adminJuniorSubtitle.
  ///
  /// In ar, this message translates to:
  /// **'قصص وصور لأصغر مشجعينا'**
  String get adminJuniorSubtitle;

  /// No description provided for @adminNewJuniorStory.
  ///
  /// In ar, this message translates to:
  /// **'قصة جونيور جديدة'**
  String get adminNewJuniorStory;

  /// No description provided for @adminEmptyJunior.
  ///
  /// In ar, this message translates to:
  /// **'لا توجد قصص جونيور بعد. اضغط + لكتابة الأولى.'**
  String get adminEmptyJunior;

  /// No description provided for @adminFanPageSubtitle.
  ///
  /// In ar, this message translates to:
  /// **'منشورات النادي مع الصور، ويمكن تثبيتها في الأعلى'**
  String get adminFanPageSubtitle;

  /// No description provided for @adminNewPost.
  ///
  /// In ar, this message translates to:
  /// **'منشور جديد'**
  String get adminNewPost;

  /// No description provided for @adminEditPost.
  ///
  /// In ar, this message translates to:
  /// **'تعديل المنشور'**
  String get adminEditPost;

  /// No description provided for @adminEmptyFanPosts.
  ///
  /// In ar, this message translates to:
  /// **'لا توجد منشورات للنادي بعد. اضغط + لكتابة الأول.'**
  String get adminEmptyFanPosts;

  /// No description provided for @adminFieldPostText.
  ///
  /// In ar, this message translates to:
  /// **'ماذا تريد أن تقول للجماهير؟'**
  String get adminFieldPostText;

  /// No description provided for @adminPinPost.
  ///
  /// In ar, this message translates to:
  /// **'تثبيت في الأعلى'**
  String get adminPinPost;

  /// No description provided for @adminPinPostHint.
  ///
  /// In ar, this message translates to:
  /// **'المنشورات المثبتة تبقى فوق كل شيء آخر في صفحة الجماهير.'**
  String get adminPinPostHint;

  /// No description provided for @adminPinnedLabel.
  ///
  /// In ar, this message translates to:
  /// **'مثبّت'**
  String get adminPinnedLabel;

  /// No description provided for @adminFanPageClosed.
  ///
  /// In ar, this message translates to:
  /// **'صفحة الجماهير مغلقة أمام المشجعين حالياً. تُحفظ منشوراتك وتظهر فور فتحها — افتحها من لوحة الإدارة على الويب، قسم Flags.'**
  String get adminFanPageClosed;

  /// No description provided for @adminFanPageOpen.
  ///
  /// In ar, this message translates to:
  /// **'صفحة الجماهير مفتوحة: المشجعون يرون هذه المنشورات الآن.'**
  String get adminFanPageOpen;

  /// No description provided for @adminPostNeedsText.
  ///
  /// In ar, this message translates to:
  /// **'اكتب شيئاً أولاً.'**
  String get adminPostNeedsText;

  /// No description provided for @adminPosted.
  ///
  /// In ar, this message translates to:
  /// **'تم النشر'**
  String get adminPosted;

  /// No description provided for @adminDeletePostTitle.
  ///
  /// In ar, this message translates to:
  /// **'حذف هذا المنشور؟'**
  String get adminDeletePostTitle;

  /// No description provided for @adminDeletePostBody.
  ///
  /// In ar, this message translates to:
  /// **'سيختفي من صفحة الجماهير مع إعجاباته وتعليقاته، ولا يمكن استعادته.'**
  String get adminDeletePostBody;

  /// No description provided for @adminPostStats.
  ///
  /// In ar, this message translates to:
  /// **'إعجابات: {likes} · تعليقات: {comments}'**
  String adminPostStats(int likes, int comments);

  /// No description provided for @adminStatusLive.
  ///
  /// In ar, this message translates to:
  /// **'منشور'**
  String get adminStatusLive;

  /// No description provided for @adminStatusHidden.
  ///
  /// In ar, this message translates to:
  /// **'مخفي'**
  String get adminStatusHidden;

  /// No description provided for @adminPostHiddenNote.
  ///
  /// In ar, this message translates to:
  /// **'أخفى أحد المشرفين هذا المنشور، لذلك لا يراه المشجعون.'**
  String get adminPostHiddenNote;

  /// No description provided for @adminDeleteArticleTitle.
  ///
  /// In ar, this message translates to:
  /// **'حذف هذا الخبر؟'**
  String get adminDeleteArticleTitle;

  /// No description provided for @adminDeleteJuniorTitle.
  ///
  /// In ar, this message translates to:
  /// **'حذف قصة الجونيور هذه؟'**
  String get adminDeleteJuniorTitle;

  /// No description provided for @adminDeleteArticleBody.
  ///
  /// In ar, this message translates to:
  /// **'سيختفي من التطبيق فوراً، ولا يمكن التراجع عن ذلك.'**
  String get adminDeleteArticleBody;

  /// No description provided for @adminDeleteProductTitle.
  ///
  /// In ar, this message translates to:
  /// **'حذف هذا المنتج؟'**
  String get adminDeleteProductTitle;

  /// No description provided for @adminDeleteProductBody.
  ///
  /// In ar, this message translates to:
  /// **'سيُزال من المتجر ومن هذه القائمة. الطلبات السابقة تحتفظ بتفاصيلها.'**
  String get adminDeleteProductBody;

  /// No description provided for @adminDeleted.
  ///
  /// In ar, this message translates to:
  /// **'تم الحذف'**
  String get adminDeleted;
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
