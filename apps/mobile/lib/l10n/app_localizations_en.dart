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

  @override
  String get signInSubtitle => 'Sign in to follow the club';

  @override
  String get fieldEmail => 'Email address';

  @override
  String get fieldPassword => 'Password';

  @override
  String get fieldDisplayName => 'Display name';

  @override
  String get actionSignIn => 'Sign in';

  @override
  String get actionSignOut => 'Sign out';

  @override
  String get actionCreateAccount => 'Create account';

  @override
  String get actionBackToSignIn => 'Back to sign in';

  @override
  String get showPassword => 'Show password';

  @override
  String get hidePassword => 'Hide password';

  @override
  String get errorEmailInvalid => 'Enter a valid email address';

  @override
  String get errorPasswordRequired => 'Enter your password';

  @override
  String get errorPasswordTooShort => 'Password must be at least 12 characters';

  @override
  String get passwordHint =>
      'At least 12 characters. A phrase you remember beats a short complex password.';

  @override
  String get checkYourEmailTitle => 'Check your email';

  @override
  String checkYourEmailBody(String email) {
    return 'We sent a verification link to $email. Open it to activate your account.';
  }

  @override
  String get homeSignedInTitle => 'Signed in';

  @override
  String get homeSignedInBody =>
      'Your account is connected to the server. Sections will appear here as they are built.';

  @override
  String get homeAccountId => 'Account ID';

  @override
  String get newsTab => 'News';

  @override
  String get newsEmpty => 'No news yet';

  @override
  String get notAvailableInYourLanguage => 'Not available in your language';

  @override
  String get coachingStaff => 'Coaching staff';

  @override
  String get featured => 'Featured';

  @override
  String get today => 'Today';

  @override
  String get yesterday => 'Yesterday';

  @override
  String daysAgo(int count) {
    return '$count days ago';
  }

  @override
  String get accountTab => 'Account';

  @override
  String get matchesTab => 'Matches';

  @override
  String get matchesEmpty => 'No matches scheduled';

  @override
  String get nextMatch => 'Next match';

  @override
  String get matchLive => 'Live';

  @override
  String get kickOffNow => 'Kick-off';

  @override
  String get sectionFixtures => 'Fixtures';

  @override
  String get sectionResults => 'Results';

  @override
  String get unitDays => 'days';

  @override
  String get unitHours => 'hrs';

  @override
  String get unitMinutes => 'min';

  @override
  String get unitSeconds => 'sec';

  @override
  String get squadTab => 'Squad';

  @override
  String get squadEmpty => 'No squad data';

  @override
  String get positionGoalkeepers => 'Goalkeepers';

  @override
  String get positionDefenders => 'Defenders';

  @override
  String get positionMidfielders => 'Midfielders';

  @override
  String get positionForwards => 'Forwards';

  @override
  String get statAppearances => 'Apps';

  @override
  String get statGoals => 'Goals';

  @override
  String get statAssists => 'Assists';

  @override
  String get factAge => 'Age';

  @override
  String get factHeight => 'Height';

  @override
  String get factNationality => 'Nationality';

  @override
  String playerStatLine(int apps, int goals, int assists) {
    return '$apps apps · $goals goals · $assists assists';
  }

  @override
  String get standingsTitle => 'League table';

  @override
  String get standingsEmpty => 'No table available';

  @override
  String get tableTeam => 'Team';

  @override
  String get tablePlayed => 'P';

  @override
  String get tableWon => 'W';

  @override
  String get tableDrawn => 'D';

  @override
  String get tableLost => 'L';

  @override
  String get tableGoalDifference => 'GD';

  @override
  String get tablePoints => 'Pts';

  @override
  String get tableForm => 'Form';

  @override
  String get tabTimeline => 'Timeline';

  @override
  String get tabLineups => 'Lineups';

  @override
  String get tabStats => 'Stats';

  @override
  String get timelineEmpty => 'No events recorded';

  @override
  String get lineupStarting => 'Starting XI';

  @override
  String get lineupBench => 'Bench';

  @override
  String get assistedBy => 'Assist';

  @override
  String get eventGoal => 'Goal';

  @override
  String get eventOwnGoal => 'Own goal';

  @override
  String get eventPenalty => 'Penalty';

  @override
  String get eventYellowCard => 'Yellow card';

  @override
  String get eventRedCard => 'Red card';

  @override
  String get eventSubstitution => 'Substitution';

  @override
  String get statPossession => 'Possession %';

  @override
  String get statShots => 'Shots';

  @override
  String get statShotsOnTarget => 'On target';

  @override
  String get statCorners => 'Corners';

  @override
  String get statFouls => 'Fouls';

  @override
  String get statOffsides => 'Offsides';

  @override
  String get notificationSettings => 'Notifications';

  @override
  String get notifyAboutSection => 'Tell me about';

  @override
  String get notifyNews => 'News';

  @override
  String get notifyMatches => 'Matches';

  @override
  String get notifyGoals => 'Goals';

  @override
  String get notifyTickets => 'Tickets';

  @override
  String get notifyStore => 'Store';

  @override
  String get notifyCommunity => 'Community';

  @override
  String get notifyFavouritePlayers => 'My players';

  @override
  String get marketingSection => 'Marketing';

  @override
  String get marketingExplanation =>
      'Separate from service notifications. Turning this off does not affect ticket or order confirmations.';

  @override
  String get notifyMarketing => 'Offers and promotions';

  @override
  String get quietHoursSection => 'Quiet hours';

  @override
  String get quietHoursNone => 'Not set';

  @override
  String quietHoursSet(String start, String end) {
    return 'From $start to $end';
  }

  @override
  String get searchTitle => 'Search';

  @override
  String get searchHint => 'Search news and players';

  @override
  String get searchPrompt => 'Type at least two characters to search';

  @override
  String searchNoResults(String term) {
    return 'No results for \"$term\"';
  }

  @override
  String get searchClear => 'Clear';

  @override
  String get follow => 'Follow';

  @override
  String get following => 'Following';

  @override
  String get followExplanation =>
      'We\'ll tell you when he scores, if \"My players\" notifications are on.';

  @override
  String get followedPlayers => 'My players';

  @override
  String get noFollowedPlayers => 'You aren\'t following any players yet';

  @override
  String get errorGeneric => 'Something went wrong. Please try again.';

  @override
  String get errorOffline => 'No connection. Check your network and try again.';

  @override
  String get errorNotFound => 'That content could not be found.';

  @override
  String get errorRateLimited =>
      'Too many attempts. Wait a moment and try again.';

  @override
  String get errorForbidden => 'You do not have permission to do that.';

  @override
  String get errorSessionEnded =>
      'Your session has ended. Please sign in again.';

  @override
  String get forgotPasswordLink => 'Forgotten your password?';

  @override
  String get forgotPasswordTitle => 'Reset your password';

  @override
  String get forgotPasswordBody =>
      'We will email you a link. It works once and expires in an hour.';

  @override
  String get forgotPasswordAction => 'Send the link';

  @override
  String get forgotPasswordSent =>
      'If that address has an account, a reset link is on its way. Check your email.';

  @override
  String get resetPasswordTitle => 'Choose a new password';

  @override
  String get resetPasswordBody =>
      'Every device will be signed out, including this one.';

  @override
  String get resetPasswordAction => 'Change my password';

  @override
  String get resetPasswordDone =>
      'Your password has been changed. Please sign in again.';

  @override
  String get resetPasswordTokenLabel => 'Code from the email';

  @override
  String get newPasswordLabel => 'New password';

  @override
  String get actionBuyTickets => 'Buy tickets';

  @override
  String get matchVersus => 'vs';

  @override
  String get pollMotm => 'Man of the Match';

  @override
  String get pollGeneric => 'Poll';

  @override
  String get actionVote => 'Vote';

  @override
  String get pollThanks => 'Thanks — your vote is counted.';

  @override
  String get pollClosed => 'Voting has closed.';
}
