import '../../../l10n/app_localizations.dart';

/// A length or a position as a player prints it: "0:04", "10:35", "1:05:30".
///
/// Western digits in every language, built here rather than by intl, whose Arabic data
/// writes Arabic-Indic digits. Lay it out left to right: media time never mirrors.
String videoClock(Duration duration) {
  final total = duration.isNegative ? 0 : duration.inSeconds;
  final hours = total ~/ 3600;
  final minutes = (total % 3600) ~/ 60;
  final seconds = total % 60;
  String two(int n) => n.toString().padLeft(2, '0');
  return hours > 0
      ? '$hours:${two(minutes)}:${two(seconds)}'
      : '$minutes:${two(seconds)}';
}

/// The same, as a screen reader says it: "10 minutes, 35 seconds".
///
/// Two units at most, as the spoken countdown does. A clock string read aloud is
/// ambiguous ("ten thirty-five" sounds like a time of day), and in Arabic a screen reader
/// spells the colon out.
String spokenVideoDuration(AppLocalizations l10n, Duration duration) {
  final total = duration.isNegative ? 0 : duration.inSeconds;
  final hours = total ~/ 3600;
  final minutes = (total % 3600) ~/ 60;
  final seconds = total % 60;
  if (hours > 0) {
    return minutes > 0
        ? l10n.videoDurationPair(
            l10n.videoHours(hours),
            l10n.videoMinutes(minutes),
          )
        : l10n.videoHours(hours);
  }
  if (minutes > 0) {
    return seconds > 0
        ? l10n.videoDurationPair(
            l10n.videoMinutes(minutes),
            l10n.videoSeconds(seconds),
          )
        : l10n.videoMinutes(minutes);
  }
  return l10n.videoSeconds(seconds);
}
