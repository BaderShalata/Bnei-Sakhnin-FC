// ignore_for_file: deprecated_member_use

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
  String get sectionImagery => 'Club imagery';

  @override
  String get sectionWorld => 'Floodlight & Tifo';

  @override
  String get showcaseTurnCards => 'Turn the cards';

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
  String get actionContinueAsGuest => 'Continue as guest';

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
  String get homeTab => 'Home';

  @override
  String get fixturesTab => 'Fixtures';

  @override
  String get videosTab => 'BSTV';

  @override
  String get videosEmpty => 'No videos yet';

  @override
  String get aboutClubTitle => 'About the club';

  @override
  String get aboutLinkFailed => 'Couldn\'t open the link. Try again.';

  @override
  String get videoPlay => 'Play';

  @override
  String get videoPause => 'Pause';

  @override
  String get videoReplay => 'Play again';

  @override
  String get videoSeek => 'Playback position';

  @override
  String get videoLoading => 'Loading the video';

  @override
  String get videoPlaybackError =>
      'This video won\'t play right now. Check your connection, then try again.';

  @override
  String get videoUnavailable => 'This video isn\'t available to watch.';

  @override
  String videoHours(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count hours',
      one: '1 hour',
    );
    return '$_temp0';
  }

  @override
  String videoMinutes(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count minutes',
      one: '1 minute',
    );
    return '$_temp0';
  }

  @override
  String videoSeconds(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count seconds',
      one: '1 second',
    );
    return '$_temp0';
  }

  @override
  String videoDurationPair(String first, String second) {
    return '$first, $second';
  }

  @override
  String videoPositionOf(String elapsed, String total) {
    return '$elapsed of $total';
  }

  @override
  String get moreTab => 'More';

  @override
  String get moreClose => 'Close';

  @override
  String get settingsTitle => 'Settings';

  @override
  String get settingsLanguageDevice => 'Device language';

  @override
  String get settingsAppearance => 'Appearance';

  @override
  String get settingsThemeSystem => 'Match the device';

  @override
  String get settingsNotificationsSignIn =>
      'Sign in to choose your notifications';

  @override
  String get fanPageTitle => 'Fan Page';

  @override
  String get sakhninJuniorTitle => 'Sakhnin Junior';

  @override
  String get sakhninJuniorNotOpenYet => 'Sakhnin Junior is not open yet';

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
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count days ago',
      one: '1 day ago',
    );
    return '$_temp0';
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
  String get matchFullTime => 'Full-time';

  @override
  String get matchHalfTime => 'Half-time';

  @override
  String get matchPostponed => 'Postponed';

  @override
  String get matchCancelled => 'Cancelled';

  @override
  String get sectionFixtures => 'Upcoming';

  @override
  String get sectionResults => 'Results';

  @override
  String get unitDays => 'Days';

  @override
  String get unitHours => 'Hrs';

  @override
  String get unitMinutes => 'Min';

  @override
  String get unitSeconds => 'Sec';

  @override
  String get unitPoints => 'points';

  @override
  String countdownKickoffIn(String time) {
    return 'Kick-off in $time';
  }

  @override
  String countdownDays(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count days',
      one: '1 day',
    );
    return '$_temp0';
  }

  @override
  String countdownHours(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count hours',
      one: '1 hour',
    );
    return '$_temp0';
  }

  @override
  String countdownMinutes(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count minutes',
      one: '1 minute',
    );
    return '$_temp0';
  }

  @override
  String get countdownUnderAMinute => 'less than a minute';

  @override
  String countdownPair(String first, String second) {
    return '$first, $second';
  }

  @override
  String get actionMatchDetails => 'Match details';

  @override
  String matchLiveMinute(int minute) {
    return 'Minute $minute';
  }

  @override
  String scorelineSemantics(
    String home,
    int homeScore,
    String away,
    int awayScore,
  ) {
    return '$home $homeScore, $away $awayScore';
  }

  @override
  String get resultWin => 'Won';

  @override
  String get resultDraw => 'Drawn';

  @override
  String get resultLoss => 'Lost';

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
    return '$position. $team. $points points. Played $played, won $won, drawn $drawn, lost $lost, goal difference $difference.';
  }

  @override
  String get squadTab => 'First team';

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
  String playerHeightCm(int cm) {
    return '$cm cm';
  }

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
  String get tablePlayedShort => 'P';

  @override
  String get tableWonShort => 'W';

  @override
  String get tableDrawnShort => 'D';

  @override
  String get tableLostShort => 'L';

  @override
  String get tableDiffShort => '+/-';

  @override
  String get tablePointsShort => 'Pts';

  @override
  String get newsLatest => 'Latest';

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
  String get eventPenaltyMissed => 'Penalty missed';

  @override
  String get eventVar => 'VAR review';

  @override
  String get eventPeriodStart => 'Start of half';

  @override
  String get eventPeriodEnd => 'End of half';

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
  String get statYellowCards => 'Yellow cards';

  @override
  String get statRedCards => 'Red cards';

  @override
  String get matchesSegmentFixtures => 'Fixtures';

  @override
  String get matchesSegmentStandings => 'Standings';

  @override
  String get matchesSegmentResults => 'Results';

  @override
  String get resultsEmpty => 'No results yet';

  @override
  String matchRound(int number) {
    return 'Round $number';
  }

  @override
  String matchRoundOf(int number) {
    return 'Round of $number';
  }

  @override
  String get matchRoundOfSixteen => 'Round of 16';

  @override
  String get matchQuarterFinal => 'Quarter-final';

  @override
  String get matchSemiFinal => 'Semi-final';

  @override
  String get matchFinal => 'Final';

  @override
  String get matchChampionshipRound => 'Championship round';

  @override
  String get matchRelegationRound => 'Relegation round';

  @override
  String get standingsNotes => 'Table notes';

  @override
  String standingsDeduction(String team, int points) {
    String _temp0 = intl.Intl.pluralLogic(
      points,
      locale: localeName,
      other: '$points points deducted',
      one: '1 point deducted',
    );
    return '$team: $_temp0';
  }

  @override
  String get matchDetailsTitle => 'Match details';

  @override
  String get tabOverview => 'Overview';

  @override
  String get tabEvents => 'Events';

  @override
  String get timelineKickOff => 'Kick-off';

  @override
  String get statsEmpty => 'No statistics recorded';

  @override
  String get tableGoals => 'Goals';

  @override
  String get eventTagCard => 'Card';

  @override
  String get eventTagSub => 'Sub';

  @override
  String get eventTagVar => 'VAR';

  @override
  String substitutionSemantics(String on, String off) {
    return '$on on for $off';
  }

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

  @override
  String get actionApply => 'Apply';

  @override
  String get actionDone => 'Done';

  @override
  String get actionOk => 'OK';

  @override
  String get actionPay => 'Pay';

  @override
  String get actionOneFewer => 'One fewer';

  @override
  String get actionOneMore => 'One more';

  @override
  String get statePleaseWait => 'Please wait…';

  @override
  String get shopTitle => 'Shop';

  @override
  String get shopEmpty => 'Nothing in the shop yet';

  @override
  String get shopErrorLoad => 'The shop could not be loaded.';

  @override
  String get shopErrorProduct => 'This product could not be loaded.';

  @override
  String get shopSoldOut => 'Sold out';

  @override
  String get shopSizeLabel => 'Select size';

  @override
  String get shopChooseSize => 'Choose a size';

  @override
  String get shopAdding => 'Adding…';

  @override
  String get shopAddToBasket => 'Add to bag';

  @override
  String shopAddedToBasket(String size) {
    return '$size added to your bag';
  }

  @override
  String shopVariantSoldOut(String size) {
    return '$size — sold out';
  }

  @override
  String shopOnlyLeft(int count) {
    return 'Only $count left';
  }

  @override
  String get shopCollectionNotice =>
      'Orders are collected at the ground. There is no delivery.';

  @override
  String get cartTitle => 'Bag';

  @override
  String cartWithCount(int count) {
    return 'Bag ($count)';
  }

  @override
  String get cartEmpty => 'Your bag is empty';

  @override
  String get cartEmptyHint => 'Anything you add is kept for you.';

  @override
  String get cartErrorLoad => 'Your bag could not be loaded.';

  @override
  String get cartSubtotal => 'Subtotal';

  @override
  String get cartDiscount => 'Discount';

  @override
  String cartDiscountWithCode(String code) {
    return 'Discount ($code)';
  }

  @override
  String get cartTotal => 'Total';

  @override
  String get fieldDiscountCode => 'Discount code';

  @override
  String get cartSignInToPay => 'Sign in to pay. Your bag will be waiting.';

  @override
  String get cartFixBasket => 'Fix your bag to continue';

  @override
  String cartPayAmount(String amount) {
    return 'Pay $amount';
  }

  @override
  String get cartCollectionNotice =>
      'Orders are collected at the ground. You will be told when yours is ready.';

  @override
  String get cartOrderPlaced => 'Order placed';

  @override
  String cartQuoteReference(String reference) {
    return 'Quote …$reference when you collect.';
  }

  @override
  String cartLineSize(String size) {
    return 'Size: $size';
  }

  @override
  String get cartRemoveItem => 'Remove from bag';

  @override
  String get ticketsTitle => 'Tickets';

  @override
  String get ticketsMatchTickets => 'Match tickets';

  @override
  String get ticketsNotOnSaleYet =>
      'Tickets are not on sale for this match yet.';

  @override
  String ticketAvailableCount(int count) {
    return '$count available';
  }

  @override
  String get ticketNotOnSale => 'Not on sale';

  @override
  String get ticketHowMany => 'How many?';

  @override
  String get ticketReserving => 'Reserving…';

  @override
  String ticketReserveAmount(String amount) {
    return 'Reserve $amount';
  }

  @override
  String get ticketReservedForYou => 'Reserved for you';

  @override
  String ticketHeldFor(String time) {
    return 'Held for $time';
  }

  @override
  String get ticketHoldExpired => 'This reservation has expired.';

  @override
  String get ticketStartingPayment => 'Starting payment…';

  @override
  String get ticketPaymentStartedTitle => 'Payment started';

  @override
  String get ticketPaymentStartedBody =>
      'Your tickets appear in your wallet as soon as the payment is confirmed.';

  @override
  String get walletAddToPhone => 'Add to phone wallet';

  @override
  String get walletPassUnavailable =>
      'Wallet passes aren’t available yet. Your ticket still works from this screen.';

  @override
  String get appealsTitle => 'Moderation & appeals';

  @override
  String get appealsIntro =>
      'Decisions the moderators made about your posts, and any appeals you have filed.';

  @override
  String get appealsEmpty =>
      'Nothing here. No moderation decisions have been made about your account.';

  @override
  String get appealActionHide => 'A post of yours was hidden';

  @override
  String get appealActionRemove => 'A post of yours was removed';

  @override
  String get appealActionSuspend => 'You were suspended from posting';

  @override
  String get appealFileButton => 'Appeal this';

  @override
  String get appealFileTitle => 'Appeal the decision';

  @override
  String get appealFileHint =>
      'Explain why you think the decision was wrong. A moderator will read this.';

  @override
  String get appealSubmit => 'Send appeal';

  @override
  String get appealStatusOpen => 'Appeal under review';

  @override
  String get appealStatusUpheld => 'Appeal reviewed — decision stands';

  @override
  String get appealStatusOverturned => 'Appeal upheld — decision reversed';

  @override
  String get appealYourWords => 'What you said';

  @override
  String get appealModeratorReply => 'Moderator’s reply';

  @override
  String get appealTooShort =>
      'Please write a little more — a moderator needs your side of it.';

  @override
  String get ticketsMyTickets => 'My tickets';

  @override
  String get ticketsWalletEmpty => 'You have no tickets yet.';

  @override
  String get ticketShowAtGate => 'Show this at the gate';

  @override
  String get ticketCodeRefreshes =>
      'This code refreshes — open the app at the ground.';

  @override
  String get membershipTitle => 'Membership';

  @override
  String get membershipCurrentTier => 'Your plan';

  @override
  String get membershipChangeOrRenew => 'Change or renew';

  @override
  String get membershipErrorLoad => 'Membership could not be loaded.';

  @override
  String get membershipSignInToJoin => 'Sign in to join.';

  @override
  String get membershipJoinForYear => 'Join for a year';

  @override
  String get membershipPaymentStarted =>
      'Payment started. Your card appears once it clears.';

  @override
  String membershipValidUntil(String date) {
    return 'Valid until $date';
  }

  @override
  String membershipExpiryNotice(int days) {
    return 'Your membership ends in $days days. Renewing now adds a year to the end date, so you lose nothing by doing it early.';
  }

  @override
  String membershipBenefitPoints(String multiplier) {
    return '$multiplier points on everything';
  }

  @override
  String membershipBenefitShopDiscount(int percent) {
    return '$percent% off the club shop';
  }

  @override
  String membershipBenefitTicketPriority(int hours) {
    return 'Tickets ${hours}h before general sale';
  }

  @override
  String get membershipBenefitSeasonTicket =>
      'A season ticket for every home match';

  @override
  String get actionCancel => 'Cancel';

  @override
  String get actionSend => 'Send';

  @override
  String get actionMore => 'More';

  @override
  String get fansTab => 'Fans';

  @override
  String get postTitle => 'Post';

  @override
  String get postActionPost => 'Post';

  @override
  String get postComposeTitle => 'Say something';

  @override
  String get postComposeHint => 'What do you want to say?';

  @override
  String get postPosting => 'Posting…';

  @override
  String get postModerationNotice =>
      'Posts are moderated. Anything abusive is taken down and can cost you the right to post.';

  @override
  String get postClubBadge => 'Club';

  @override
  String get postAuthorSupporter => 'Supporter';

  @override
  String get postActionLike => 'Like';

  @override
  String get postActionUnlike => 'Remove your like';

  @override
  String get postActionReply => 'Reply';

  @override
  String get postActionStopReplying => 'Stop replying';

  @override
  String postReplyingTo(String name) {
    return 'Replying to $name';
  }

  @override
  String get postCommentHint => 'Add a comment';

  @override
  String get postNoComments => 'No comments yet';

  @override
  String get postHiddenNotice => 'A moderator has hidden this post.';

  @override
  String get postGone => 'This post is no longer here.';

  @override
  String get postErrorLoad => 'This post could not be loaded.';

  @override
  String get postFeedEmpty => 'Nothing here yet — say the first thing';

  @override
  String get postFeedNotOpenYet => 'The supporters’ feed is not open yet';

  @override
  String get postFeedOpensLater => 'It will open when the club is ready.';

  @override
  String get postFeedErrorLoad => 'The feed could not be loaded';

  @override
  String get postActionReport => 'Report';

  @override
  String get postActionBlock => 'Block';

  @override
  String get postActionBlockSupporter => 'Block this supporter';

  @override
  String postBlockConfirmTitle(String name) {
    return 'Block $name?';
  }

  @override
  String get postBlockConfirmBody =>
      'You will not see their posts, and they will not see yours.';

  @override
  String get postReportWhy => 'Why are you reporting this?';

  @override
  String get postReportThanks => 'Reported. A moderator will look at it.';

  @override
  String get postReportSpam => 'Spam';

  @override
  String get postReportAbuse => 'Abuse';

  @override
  String get postReportHate => 'Hate speech';

  @override
  String get postReportHarassment => 'Harassment';

  @override
  String get postReportViolence => 'Violence';

  @override
  String get postReportIllegal => 'Something illegal';

  @override
  String get postReportOther => 'Something else';

  @override
  String get postTimeNow => 'now';

  @override
  String postTimeMinutes(int count) {
    return '${count}m';
  }

  @override
  String postTimeHours(int count) {
    return '${count}h';
  }

  @override
  String postTimeDays(int count) {
    return '${count}d';
  }

  @override
  String get pointsTitle => 'Points';

  @override
  String get pointsAndLeaderboard => 'Points and leaderboard';

  @override
  String get pointsYourPoints => 'Your points';

  @override
  String pointsRankOf(int rank, int total) {
    return 'Ranked $rank of $total';
  }

  @override
  String get pointsLeaderboard => 'Leaderboard';

  @override
  String get pointsLeaderboardEmpty => 'Nobody has scored yet.';

  @override
  String get pointsHowEarned => 'How you earned them';

  @override
  String pointsBalanceAfter(int balance) {
    return 'Balance after: $balance';
  }

  @override
  String get pointsReasonPrediction => 'Match prediction';

  @override
  String get pointsReasonPoll => 'Voting in a poll';

  @override
  String get pointsReasonCorrection => 'Adjustment';

  @override
  String get lineupCaptainShort => 'C';

  @override
  String get lineupCaptain => 'Captain';

  @override
  String get lineupPositionGoalkeeper => 'Goalkeeper';

  @override
  String get lineupPositionDefender => 'Defender';

  @override
  String get lineupPositionMidfielder => 'Midfielder';

  @override
  String get lineupPositionForward => 'Forward';

  @override
  String lineupShirtNumber(int number) {
    return 'No. $number';
  }

  @override
  String lineupFormation(String formation) {
    return 'Formation $formation';
  }

  @override
  String get lineupsPending =>
      'Lineups are announced about an hour before kick-off';

  @override
  String lineupCameOn(int minute) {
    return 'Came on in minute $minute';
  }

  @override
  String lineupWentOff(int minute) {
    return 'Substituted in minute $minute';
  }

  @override
  String lineupGoals(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count goals',
      one: '1 goal',
    );
    return '$_temp0';
  }

  @override
  String get resetPasswordPasteHint => 'Paste the whole link if that is easier';

  @override
  String get socialContinueWithApple => 'Continue with Apple';

  @override
  String get socialContinueWithGoogle => 'Continue with Google';

  @override
  String get socialDividerOr => 'or';

  @override
  String socialSignInNotInThisBuild(String provider) {
    return 'Signing in with $provider isn’t available in this version of the app yet. You can use your email address instead.';
  }

  @override
  String socialSignInUnavailable(String provider) {
    return 'Signing in with $provider isn’t available yet. You can use your email address instead.';
  }

  @override
  String socialSignInInvalidToken(String provider) {
    return 'We couldn’t confirm your $provider sign-in. Please try again.';
  }

  @override
  String socialSignInEmailRequired(String provider) {
    return 'Your $provider account didn’t share an email address, and we need one to create your account. Try again and allow it to share one, or create an account with your email address.';
  }

  @override
  String get socialSignInAccountUnavailable =>
      'This account can’t be signed in to. If you think that’s a mistake, contact the club.';

  @override
  String get socialSignInDifferentMethod =>
      'This email address is already linked to a different way of signing in. Try that one instead.';

  @override
  String socialSignInFailed(String provider) {
    return 'Signing in with $provider didn’t work. Please try again.';
  }

  @override
  String socialSignInTryAgainShortly(String provider) {
    return 'We couldn’t finish signing you in with $provider just now. Please try again in a moment.';
  }

  @override
  String get adminTitle => 'Club admin';

  @override
  String get adminSubtitle => 'Manage what supporters see in the app.';

  @override
  String get adminNews => 'News';

  @override
  String get adminNewsSubtitle => 'Write, edit and publish articles';

  @override
  String get adminShop => 'Shop';

  @override
  String get adminShopSubtitle => 'Products, photos, sizes and stock';

  @override
  String get adminVideos => 'BSTV';

  @override
  String get adminVideosSubtitle => 'Add and publish club videos';

  @override
  String get adminMoreOnWeb =>
      'Matches, tickets, polls and moderation are managed in the web admin panel.';

  @override
  String get adminNewArticle => 'New article';

  @override
  String get adminEditArticle => 'Edit article';

  @override
  String get adminNewProduct => 'New product';

  @override
  String get adminEditProduct => 'Edit product';

  @override
  String get adminNewVideo => 'New video';

  @override
  String get adminEditVideo => 'Edit video';

  @override
  String get adminStatusDraft => 'Draft';

  @override
  String get adminStatusScheduled => 'Scheduled';

  @override
  String get adminStatusPublished => 'Published';

  @override
  String get adminStatusArchived => 'Archived';

  @override
  String get adminStatusOnSale => 'On sale';

  @override
  String get adminLanguageArabic => 'Arabic';

  @override
  String get adminLanguageHebrew => 'Hebrew';

  @override
  String get adminLanguageEnglish => 'English';

  @override
  String get adminFieldTitle => 'Title';

  @override
  String get adminFieldSummary => 'Summary (optional)';

  @override
  String get adminFieldBody => 'Article text';

  @override
  String get adminFieldName => 'Name';

  @override
  String get adminFieldDescription => 'Description (optional)';

  @override
  String get adminFieldCategory => 'Category';

  @override
  String get adminNoCategory => 'No category';

  @override
  String get adminFieldFeatured => 'Featured';

  @override
  String get adminFeaturedArticleHint => 'Shown larger, at the top of the news';

  @override
  String get adminFeaturedVideoHint => 'Shown first in BSTV';

  @override
  String get adminFieldPrice => 'Price (₪)';

  @override
  String get adminFieldVideoUrl => 'Video link';

  @override
  String get adminVideoUrlHint =>
      'An https:// link to an MP4 file or an HLS (.m3u8) stream';

  @override
  String get adminFieldDuration => 'Length (minutes:seconds)';

  @override
  String get adminDurationHint => 'Leave empty to read it from the video';

  @override
  String get adminTitlesSection => 'Titles and text';

  @override
  String get adminTitlesHint =>
      'Fill in at least one language. Supporters see their own language when it is there, and Arabic otherwise.';

  @override
  String get adminPhoto => 'Photo';

  @override
  String get adminCoverPhoto => 'Cover photo';

  @override
  String get adminThumbnail => 'Thumbnail';

  @override
  String get adminChoosePhoto => 'Choose from library';

  @override
  String get adminTakePhoto => 'Take a photo';

  @override
  String get adminRemovePhoto => 'Remove photo';

  @override
  String get adminPhotoDescription => 'Describe the photo (for screen readers)';

  @override
  String get adminPhotoDescriptionHint => 'If left empty, the title is used';

  @override
  String get adminPhotoUploading => 'Uploading photo…';

  @override
  String get adminPhotoNeedsDescription =>
      'Add a title or describe the photo before choosing it.';

  @override
  String get adminPhotoUnsupported =>
      'That photo format isn’t supported. Use JPEG, PNG or WebP.';

  @override
  String get adminPhotoTooLarge => 'Photos must be under 8 MB.';

  @override
  String get adminPhotoUploadFailed => 'The photo didn’t upload. Try again.';

  @override
  String get adminPhotoNoAccess => 'This account can’t upload photos.';

  @override
  String get adminSave => 'Save';

  @override
  String get adminSaved => 'Saved';

  @override
  String get adminPublish => 'Publish';

  @override
  String get adminPublishedNow => 'Published — supporters can see it now';

  @override
  String get adminUnpublish => 'Unpublish';

  @override
  String get adminArchive => 'Archive';

  @override
  String get adminDelete => 'Delete';

  @override
  String get adminPutOnSale => 'Put on sale';

  @override
  String get adminMoveToDraft => 'Back to draft';

  @override
  String get adminCancel => 'Cancel';

  @override
  String get adminDeleteVideoTitle => 'Delete this video?';

  @override
  String get adminDeleteVideoBody =>
      'It disappears from the app and can’t be restored.';

  @override
  String get adminDiscardTitle => 'Discard changes?';

  @override
  String get adminDiscardBody => 'Your changes haven’t been saved.';

  @override
  String get adminDiscard => 'Discard';

  @override
  String get adminKeepEditing => 'Keep editing';

  @override
  String adminStatusLabel(String status) {
    return 'Status: $status';
  }

  @override
  String get adminNeedOneLanguage =>
      'Fill in the title and text in at least one language.';

  @override
  String adminLanguageIncomplete(String language) {
    return '$language: fill in both the title and the text, or leave both empty.';
  }

  @override
  String get adminNeedVideoTitle => 'Add a title in at least one language.';

  @override
  String adminLanguageNeedsTitle(String language) {
    return '$language: add a title, or clear the description.';
  }

  @override
  String get adminNeedArabicName => 'The Arabic name is required.';

  @override
  String get adminInvalidPrice =>
      'Enter a price in shekels, for example 249 or 249.90.';

  @override
  String get adminInvalidVideoUrl => 'The video link must start with https://';

  @override
  String get adminInvalidDuration =>
      'Enter the length as minutes:seconds, for example 4:35.';

  @override
  String get adminDurationUndetected =>
      'Couldn’t read the video’s length. Check the link, or enter the length as minutes:seconds.';

  @override
  String get adminCheckingVideo => 'Reading the video…';

  @override
  String get adminInvalidQuantity =>
      'Enter a whole number, for example 12 or -3.';

  @override
  String get adminNeedSku => 'A stock code is required.';

  @override
  String get adminSizes => 'Sizes and stock';

  @override
  String get adminNoSizes =>
      'No sizes yet. Add one before putting the product on sale.';

  @override
  String get adminSaveProductFirst =>
      'Save the product first, then add its sizes.';

  @override
  String get adminAddSize => 'Add size';

  @override
  String get adminEditSize => 'Edit size';

  @override
  String get adminFieldSize => 'Size (e.g. M or 42; empty for one size)';

  @override
  String get adminOneSize => 'One size';

  @override
  String get adminFieldSku => 'Stock code';

  @override
  String get adminFieldOpeningStock => 'Opening stock';

  @override
  String get adminSizeOnSale => 'Available to buy';

  @override
  String adminVariantLine(String price, int available, int reserved) {
    return '$price · $available available · $reserved reserved';
  }

  @override
  String adminProductLine(String price, int available) {
    return '$price · $available available';
  }

  @override
  String get adminSoldOut => 'Sold out';

  @override
  String get adminLowStock => 'Low stock';

  @override
  String get adminMoveStock => 'Update stock';

  @override
  String get adminStockReason => 'Reason';

  @override
  String get adminStockReceived => 'Received';

  @override
  String get adminStockAdjustment => 'Counted / corrected';

  @override
  String get adminStockReturned => 'Returned';

  @override
  String get adminStockChange => 'Change (+12 added, -3 removed)';

  @override
  String get adminStockNote => 'Note (optional)';

  @override
  String adminOnHand(int count) {
    return 'On hand: $count';
  }

  @override
  String get adminEmptyNews => 'No articles yet. Tap + to write the first one.';

  @override
  String get adminEmptyShop => 'No products yet. Tap + to add the first one.';

  @override
  String get adminEmptyVideos => 'No videos yet. Tap + to add the first one.';

  @override
  String get adminUntitled => 'Untitled';

  @override
  String adminLanguageNeedsName(String language) {
    return '$language: add a name, or clear the description.';
  }

  @override
  String get adminJuniorSubtitle => 'Stories and photos for our youngest fans';

  @override
  String get adminNewJuniorStory => 'New Junior story';

  @override
  String get adminEmptyJunior =>
      'No Junior stories yet. Tap + to write the first one.';

  @override
  String get adminFanPageSubtitle =>
      'Club posts with photos, pinned to the top if you like';

  @override
  String get adminNewPost => 'New post';

  @override
  String get adminEditPost => 'Edit post';

  @override
  String get adminEmptyFanPosts =>
      'No club posts yet. Tap + to write the first one.';

  @override
  String get adminFieldPostText => 'What do you want to tell the fans?';

  @override
  String get adminPinPost => 'Pin to the top';

  @override
  String get adminPinPostHint =>
      'Pinned posts stay above everything else on the Fan Page.';

  @override
  String get adminPinnedLabel => 'Pinned';

  @override
  String get adminFanPageClosed =>
      'The Fan Page is closed to fans for now. Your posts are kept and appear the moment it opens — switch it on in the web admin under Flags.';

  @override
  String get adminFanPageOpen =>
      'The Fan Page is open: fans see these posts now.';

  @override
  String get adminPostNeedsText => 'Write something first.';

  @override
  String get adminPosted => 'Posted';

  @override
  String get adminDeletePostTitle => 'Delete this post?';

  @override
  String get adminDeletePostBody =>
      'It disappears from the Fan Page with its likes and comments, and can’t be restored.';

  @override
  String adminPostStats(int likes, int comments) {
    return 'Likes: $likes · Comments: $comments';
  }

  @override
  String get adminStatusLive => 'Live';

  @override
  String get adminStatusHidden => 'Hidden';

  @override
  String get adminPostHiddenNote =>
      'A moderator hid this post, so fans can’t see it.';

  @override
  String get adminDeleteArticleTitle => 'Delete this article?';

  @override
  String get adminDeleteJuniorTitle => 'Delete this Junior story?';

  @override
  String get adminDeleteArticleBody =>
      'It disappears from the app straight away. This can’t be undone.';

  @override
  String get adminDeleteProductTitle => 'Delete this product?';

  @override
  String get adminDeleteProductBody =>
      'It’s removed from the shop and from this list. Past orders keep their details.';

  @override
  String get adminDeleted => 'Deleted';
}
