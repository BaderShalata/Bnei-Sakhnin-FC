import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/gestures.dart';
import 'package:flutter/widgets.dart';
import 'package:plugin_platform_interface/plugin_platform_interface.dart';
import 'package:youtube_player_platform_interface/youtube_player_platform_interface.dart';

/// YouTube's player for widget tests, which have no WebView to put it in.
///
/// Installed in place of the platform's, it records every player the app makes and what
/// the app tells it, and lets a test speak for YouTube — ready, playing, an error — and for
/// the supporter's finger on YouTube's own links and buttons. The same approach as the
/// youtube_player package's own tests.
final class FakeYouTubePlatform extends YoutubePlayerPlatform
    with MockPlatformInterfaceMixin {
  /// Every player made, oldest first: a retry makes a new one.
  final hosts = <FakeYouTubeHost>[];

  /// Links the player asked the platform to open outside the app.
  final opened = <Uri>[];

  FakeYouTubeHost get current => hosts.last;

  /// Puts a new fake in place for the test that calls it.
  static FakeYouTubePlatform install() {
    final platform = FakeYouTubePlatform();
    YoutubePlayerPlatform.instance = platform;
    return platform;
  }

  @override
  Future<YoutubePlayerHost> createHost(YoutubeHostParams params) async {
    final host = FakeYouTubeHost(params);
    hosts.add(host);
    return host;
  }

  @override
  bool openExternal(Uri uri) {
    opened.add(uri);
    return true;
  }
}

/// One player: what it was made with, what it was told, and YouTube's side of it.
final class FakeYouTubeHost implements YoutubePlayerHost {
  FakeYouTubeHost(this.params);

  /// The video, the embed's player variables (`hl`, `start`, `autoplay`, ...) and the rest.
  final YoutubeHostParams params;

  /// Every command and what came with it, in order.
  final calls = <(PlayerMethod, List<Object?>)>[];

  /// Held button taps the app let through (true) or dropped (false), by click id.
  final resolved = <int, bool>{};

  /// What the player's view was asked to win from the page around it.
  Set<Factory<OneSequenceGestureRecognizer>> gestureRecognizers = const {};

  bool disposed = false;

  final _events = StreamController<PlayerEvent>.broadcast(sync: true);
  final _navigations = StreamController<NavigationRequest>.broadcast(
    sync: true,
  );

  /// YouTube says something. A player that has been let go says nothing more.
  void emit(PlayerEvent event) {
    if (!disposed) _events.add(event);
  }

  /// The supporter taps something in YouTube's player that would leave it — a link (the
  /// title, the channel, the logo, a related video) — or, with no address, one of its
  /// buttons, which YouTube holds until the app says whether it goes through.
  void tap(NavigationRequest request) {
    if (!disposed) _navigations.add(request);
  }

  int count(PlayerMethod method) => calls.where((c) => c.$1 == method).length;

  /// What came with each [method] command, in order.
  List<List<Object?>> argumentsOf(PlayerMethod method) => [
    for (final (called, arguments) in calls)
      if (called == method) arguments,
  ];

  @override
  Stream<PlayerEvent> get events => _events.stream;

  @override
  Stream<NavigationRequest> get navigations => _navigations.stream;

  @override
  bool get supportsElementControl => true;

  @override
  void setHiddenElements(Set<PlayerElement> elements) {}

  @override
  void resolveClick(int clickId, {required bool allow}) =>
      resolved[clickId] = allow;

  @override
  Stream<bool> get fullscreenChanges => const Stream.empty();

  @override
  void call(PlayerMethod method, [List<Object?> args = const []]) =>
      calls.add((method, args));

  @override
  Future<Object?> query(
    PlayerMethod method, [
    List<Object?> args = const [],
  ]) async {
    calls.add((method, args));
    return null;
  }

  @override
  void setBackgroundColor(Color color) {}

  @override
  void exitFullscreen() {}

  @override
  Widget buildView({
    Set<Factory<OneSequenceGestureRecognizer>> gestureRecognizers = const {},
  }) {
    this.gestureRecognizers = gestureRecognizers;
    return const SizedBox.expand(key: Key('youtube-view'));
  }

  @override
  void dispose() {
    disposed = true;
    unawaited(_events.close());
    unawaited(_navigations.close());
  }
}
