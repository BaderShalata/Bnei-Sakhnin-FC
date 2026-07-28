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
}
