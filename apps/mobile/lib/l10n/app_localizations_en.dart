// ignore: unused_import
import 'package:intl/intl.dart' as intl;
import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for English (`en`).
class AppLocalizationsEn extends AppLocalizations {
  AppLocalizationsEn([String locale = 'en']) : super(locale);

  @override
  String get appTitle => 'Bnei Sakhnin';

  @override
  String get designSystemTitle => 'Design system';

  @override
  String get sectionColour => 'Colour';

  @override
  String get sectionTypography => 'Typography';

  @override
  String get sectionSpacing => 'Spacing';

  @override
  String get sectionRadius => 'Radius';

  @override
  String get sectionMotion => 'Motion';

  @override
  String get sectionTouchTargets => 'Touch targets';

  @override
  String get sectionStates => 'States';

  @override
  String get stateLoading => 'Loading';

  @override
  String get stateEmpty => 'Nothing here yet';

  @override
  String get stateError => 'Something went wrong';

  @override
  String get stateOffline => 'No connection';

  @override
  String get actionRetry => 'Try again';

  @override
  String get themeLight => 'Light';

  @override
  String get themeDark => 'Dark';

  @override
  String get languageLabel => 'Language';

  @override
  String get touchTargetNote => 'Minimum 48×48';
}
