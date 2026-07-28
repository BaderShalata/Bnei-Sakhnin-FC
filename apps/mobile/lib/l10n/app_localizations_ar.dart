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
}
