import 'package:flutter_cache_manager/flutter_cache_manager.dart';

/// Players' photos on the lineup pitch, kept on the phone once they have been seen.
///
/// The API names each copy by its content (`…/photo?v=<hash>`), as it does crests, so a new
/// photo arrives under a new address and an old one never changes. A photo is fetched once
/// per phone and drawn from disk after that, including at the stadium with no signal, when
/// the lineup is most often looked at. Kept apart from the crests: a season brings a few
/// dozen badges but several hundred faces, and one must not push the other out.
final playerPhotoCacheManager = CacheManager(
  Config(
    'player-photos',
    // A season, so a player seen in August is still on the phone for the return fixture.
    stalePeriod: const Duration(days: 300),
    // Every squad the club meets in a season, twice over; each photo is a few kilobytes.
    maxNrOfCacheObjects: 1000,
  ),
);
