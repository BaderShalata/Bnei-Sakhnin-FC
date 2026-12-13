import 'package:flutter_cache_manager/flutter_cache_manager.dart';

/// Team crests, kept on the phone once they have been seen.
///
/// A crest changes perhaps once in a decade, and the API names every copy by its content
/// (`…/crest?v=<hash>`), so a redrawn badge arrives under a new address rather than over
/// the old one. Each crest is therefore fetched once per phone and drawn from disk after
/// that — on every screen, after every restart, with no signal at the stadium. The server
/// marks the current copies as unchanging for a year, and the cache keeps what it has for
/// as long, so a team that drops out of the league is forgotten only after a season of
/// not being shown.
final crestCacheManager = CacheManager(
  Config(
    'crests',
    stalePeriod: const Duration(days: 365),
    // Two leagues' worth of badges with room for cup opponents; each is a few kilobytes.
    maxNrOfCacheObjects: 400,
  ),
);
