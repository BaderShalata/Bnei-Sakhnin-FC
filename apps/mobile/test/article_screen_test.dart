// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sakhnin_mobile/design_system/app_theme.dart';
import 'package:sakhnin_mobile/features/news/data/article.dart';
import 'package:sakhnin_mobile/features/news/data/news_repository.dart';
import 'package:sakhnin_mobile/features/news/presentation/article_screen.dart';
import 'package:sakhnin_mobile/features/news/presentation/news_feed_screen.dart';
import 'package:sakhnin_mobile/l10n/app_localizations.dart';

/// One story: its date in Western digits in every language, and an honest error when the
/// answer cannot be read, rather than a skeleton that never ends.
class _News implements NewsRepository {
  _News({this.error});

  final Object? error;

  @override
  Future<ArticleDetail> bySlug(String slug, {required String locale}) async {
    if (error != null) throw error!;
    return ArticleDetail(
      id: 'a1',
      slug: slug,
      title: 'Headline',
      locale: locale,
      isFallbackLocale: false,
      body: 'First paragraph.\n\nSecond paragraph.',
      publishedAt: DateTime(2026, 12, 3, 12),
      categoryName: 'Club',
    );
  }

  @override
  noSuchMethod(Invocation invocation) => throw UnimplementedError();
}

Widget _app(_News news, Locale locale) => ProviderScope(
  overrides: [newsRepositoryProvider.overrideWithValue(news)],
  child: MaterialApp(
    locale: locale,
    theme: AppTheme.light(locale),
    supportedLocales: AppLocalizations.supportedLocales,
    localizationsDelegates: const [
      AppLocalizations.delegate,
      // ignore: deprecated_member_use
      GlobalMaterialLocalizations.delegate,
      GlobalWidgetsLocalizations.delegate,
      // ignore: deprecated_member_use
      GlobalCupertinoLocalizations.delegate,
    ],
    home: const ArticleScreen(slug: 'story'),
  ),
);

void main() {
  testWidgets('the date has Western digits and reads in the language\'s order', (
    tester,
  ) async {
    for (final locale in AppLocalizations.supportedLocales) {
      await tester.pumpWidget(_app(_News(), locale));
      await tester.pump();
      await tester.pump(const Duration(seconds: 1));

      final date = find.textContaining('2026');
      expect(date, findsOneWidget, reason: locale.languageCode);
      final text = tester.widget<Text>(date);
      expect(text.data, contains('3'));
      expect(
        text.data,
        isNot(matches(RegExp('[٠-٩۰-۹]'))),
        reason: '${locale.languageCode}: Western digits only',
      );
      // Not pinned left to right: a date with a month name in it is words, and takes the
      // direction of the language it is written in.
      expect(text.textDirection, isNull);
      expect(find.text('Second paragraph.'), findsOneWidget);
    }
  });

  testWidgets('an answer that is not an API error ends in the error state', (
    tester,
  ) async {
    await tester.pumpWidget(
      _app(_News(error: const FormatException('bad body')), const Locale('en')),
    );
    await tester.pump();
    await tester.pump(const Duration(seconds: 1));

    expect(find.text('Try again'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
}
