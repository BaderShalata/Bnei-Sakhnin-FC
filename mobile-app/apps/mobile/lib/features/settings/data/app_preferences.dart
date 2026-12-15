import 'dart:async';
import 'dart:ui' show Locale;

// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours. Only ThemeMode is taken from it.
// ignore: deprecated_member_use
import 'package:flutter/material.dart' show ThemeMode;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// Where the supporter's language and appearance are kept between launches.
///
/// In the secure storage the app already carries for its session, rather than in a
/// preferences package added for two short words. Neither is a secret; it is simply the
/// storage the app has, and it outlives a restart, which is all these need.
class AppPreferencesStore {
  const AppPreferencesStore(this._storage);

  final FlutterSecureStorage _storage;

  static const localeKey = 'settings.locale';
  static const themeModeKey = 'settings.themeMode';

  Future<String?> read(String key) => _storage.read(key: key);

  /// Keeps [value], or forgets [key] when it is null, which brings back the setting's
  /// default at the next launch.
  Future<void> write(String key, String? value) => value == null
      ? _storage.delete(key: key)
      : _storage.write(key: key, value: value);
}

final appPreferencesStoreProvider = Provider<AppPreferencesStore>(
  (ref) => const AppPreferencesStore(FlutterSecureStorage()),
);

/// A setting that starts at its default, takes the stored choice once storage answers, and
/// keeps every choice made after that.
///
/// A [StateController], so `ref.read(provider.notifier).state = value` sets it from
/// anywhere, exactly as it did when these were plain state providers. The stored choice
/// arrives a moment after launch, while the launch intro still covers the app.
abstract class RememberedSetting<T> extends StateController<T> {
  RememberedSetting(
    this._store,
    this._key,
    super.initial, {
    bool remember = true,
  }) : _remember = remember {
    if (remember) unawaited(_restore());
  }

  final AppPreferencesStore _store;
  final String _key;
  final bool _remember;

  /// Set by the first choice made in this session, so a slow read cannot undo it.
  bool _chosen = false;

  /// The value [stored] names, or null when it names nothing this app knows. A record, so
  /// that a setting whose value can itself be null (the language, when it follows the
  /// device) can name that too.
  (T,)? decode(String stored);

  /// What to keep for [value]; null forgets the key.
  String? encode(T value);

  Future<void> _restore() async {
    final String? stored;
    try {
      stored = await _store.read(_key);
    } on Object {
      // No storage to be had (a widget test, a platform without a keychain): the default
      // stands, which is what the app did before it remembered anything.
      return;
    }
    if (stored == null || _chosen || !mounted) return;
    // Straight to the controller's own setter: this is the stored choice coming back, not
    // a new one to store again.
    if (decode(stored) case (final value,)) super.state = value;
  }

  @override
  set state(T value) {
    _chosen = true;
    super.state = value;
    if (_remember) unawaited(_keep(value));
  }

  Future<void> _keep(T value) async {
    try {
      await _store.write(_key, encode(value));
    } on Object {
      // Kept for this session either way; the next launch starts from the default.
    }
  }
}

/// The language the supporter chose, or null to follow the device.
///
/// Arabic until they choose ([defaultLocale]): the club's first language, whatever the
/// phone is set to. Following the device is a choice of its own in Settings, kept as
/// "device", so that it survives a restart rather than falling back to Arabic.
class LocaleSetting extends RememberedSetting<Locale?> {
  /// [pinned] fixes the language for the life of the app and leaves storage alone.
  LocaleSetting(AppPreferencesStore store, {Locale? pinned})
    : super(
        store,
        AppPreferencesStore.localeKey,
        pinned ?? defaultLocale,
        remember: pinned == null,
      );

  /// The language the app opens in until the supporter picks one.
  static const defaultLocale = Locale('ar');

  /// What is kept for "follow the device".
  static const _device = 'device';

  /// The languages the app speaks, as `supportedLocales` in main.dart lists them. A stored
  /// code outside them (from some later build, say) is ignored rather than handed to the
  /// app as a language it would only fall back from.
  static const _languages = {'ar', 'he', 'en'};

  @override
  (Locale?,)? decode(String stored) => stored == _device
      ? (null,)
      : _languages.contains(stored)
      ? (Locale(stored),)
      : null;

  @override
  String encode(Locale? value) => value?.languageCode ?? _device;
}

/// Light, dark, or whatever the device is set to.
class ThemeModeSetting extends RememberedSetting<ThemeMode> {
  ThemeModeSetting(AppPreferencesStore store)
    : super(store, AppPreferencesStore.themeModeKey, ThemeMode.system);

  @override
  (ThemeMode,)? decode(String stored) =>
      switch (ThemeMode.values.asNameMap()[stored]) {
        final mode? => (mode,),
        null => null,
      };

  @override
  String? encode(ThemeMode value) =>
      value == ThemeMode.system ? null : value.name;
}

/// Build-time locale override, for the RTL screenshot sweep.
///
///   flutter drive --dart-define=LOCALE_OVERRIDE=ar ...
///
/// Empty in every normal build, so this cannot affect a real one. It exists because
/// verifying Arabic and Hebrew layout has to be repeatable — the alternative is changing
/// the simulator's language by hand and hoping to remember to change it back. A build made
/// with it neither reads a stored language nor leaves one behind.
const _localeOverride = String.fromEnvironment('LOCALE_OVERRIDE');

/// The language the app is in: Arabic until the supporter chooses, and null when they
/// chose to follow the device.
final localeProvider = StateNotifierProvider<LocaleSetting, Locale?>(
  (ref) => LocaleSetting(
    ref.watch(appPreferencesStoreProvider),
    pinned: _localeOverride.isEmpty ? null : Locale(_localeOverride),
  ),
);

/// The theme override. [ThemeMode.system] means "follow the device".
final themeModeProvider = StateNotifierProvider<ThemeModeSetting, ThemeMode>(
  (ref) => ThemeModeSetting(ref.watch(appPreferencesStoreProvider)),
);
