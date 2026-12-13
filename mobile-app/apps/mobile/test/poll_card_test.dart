// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sakhnin_mobile/design_system/app_theme.dart';
import 'package:sakhnin_mobile/features/engagement/data/poll.dart';
import 'package:sakhnin_mobile/features/engagement/presentation/poll_card.dart';
import 'package:sakhnin_mobile/l10n/app_localizations.dart';
import 'package:sakhnin_mobile/main.dart';

/// The poll card in its two states.
///
/// The rule that matters visually is the one the API already enforces: the tally is not
/// shown to someone who has not voted. If the card rendered a bar from a null count it
/// would draw every option at zero, which reads as "nobody voted for this" — a statement
/// the poll is not making.
Poll _poll({
  required bool voted,
  int? total,
  List<int?> counts = const [null, null],
}) => Poll(
  id: 'p1',
  type: 'motm',
  question: 'من هو رجل المباراة؟',
  multiSelect: false,
  maxSelections: 1,
  closesAt: DateTime.now().add(const Duration(days: 1)),
  open: !voted,
  hasVoted: voted,
  totalVotes: total,
  options: [
    PollOption(
      id: 'o1',
      label: 'لاعب 1',
      voteCount: counts[0],
      votedByMe: voted,
    ),
    PollOption(
      id: 'o2',
      label: 'لاعب 2',
      voteCount: counts[1],
      votedByMe: false,
    ),
  ],
);

Widget _host(Poll poll) => ProviderScope(
  child: MaterialApp(
    locale: const Locale('ar'),
    theme: AppTheme.light(const Locale('ar')),
    supportedLocales: supportedLocales,
    localizationsDelegates: const [
      AppLocalizations.delegate,
      // ignore: deprecated_member_use
      GlobalMaterialLocalizations.delegate,
      GlobalWidgetsLocalizations.delegate,
      // ignore: deprecated_member_use
      GlobalCupertinoLocalizations.delegate,
    ],
    home: Scaffold(
      body: PollCard(poll: poll, locale: 'ar'),
    ),
  ),
);

void main() {
  testWidgets('before voting it offers choices and no numbers', (tester) async {
    await tester.pumpWidget(_host(_poll(voted: false)));
    await tester.pumpAndSettle();

    expect(find.text('لاعب 1'), findsOneWidget);
    expect(find.byIcon(Icons.radio_button_unchecked), findsNWidgets(2));
    // No percentages anywhere: the tally is hidden until this supporter has voted.
    expect(find.textContaining('%'), findsNothing);
  });

  testWidgets('the vote button is disabled until something is chosen', (
    tester,
  ) async {
    await tester.pumpWidget(_host(_poll(voted: false)));
    await tester.pumpAndSettle();

    final button = tester.widget<FilledButton>(find.byType(FilledButton));
    expect(button.onPressed, isNull);

    await tester.tap(find.text('لاعب 1'));
    await tester.pumpAndSettle();

    expect(
      tester.widget<FilledButton>(find.byType(FilledButton)).onPressed,
      isNotNull,
    );
  });

  testWidgets(
    'choosing a second option replaces the first in a single-select poll',
    (tester) async {
      await tester.pumpWidget(_host(_poll(voted: false)));
      await tester.pumpAndSettle();

      await tester.tap(find.text('لاعب 1'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('لاعب 2'));
      await tester.pumpAndSettle();

      // Exactly one selected, or the server would reject the vote the card just offered.
      expect(find.byIcon(Icons.radio_button_checked), findsOneWidget);
    },
  );

  testWidgets(
    'after voting it shows the result and marks the supporter’s own choice',
    (tester) async {
      await tester.pumpWidget(
        _host(_poll(voted: true, total: 4, counts: [3, 1])),
      );
      await tester.pumpAndSettle();

      expect(find.text('75%'), findsOneWidget);
      expect(find.text('25%'), findsOneWidget);
      // A tick as well as the tinted bar — colour alone says nothing in direct sun.
      expect(find.byIcon(Icons.check_circle), findsOneWidget);
    },
  );

  testWidgets('a closed poll with no votes does not draw every bar full', (
    tester,
  ) async {
    // Dividing by a zero total is the obvious way to render 100% for everything.
    await tester.pumpWidget(
      _host(_poll(voted: true, total: 0, counts: [0, 0])),
    );
    await tester.pumpAndSettle();

    expect(find.text('0%'), findsNWidgets(2));
  });
}
