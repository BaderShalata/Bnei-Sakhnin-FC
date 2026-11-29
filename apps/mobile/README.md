# apps/mobile — Flutter supporter app (iOS + Android)

**Built.** News, matches, league table, squad, staff, search, favourites and notification
settings are working against the API.

Feature-first structure with a pragmatic clean-architecture split. Riverpod, Dio,
flutter_secure_storage, ARB localisations. See `docs/ARCHITECTURE.md` §4.

Freezed, Drift and GoRouter appear in the architecture and are **not in use** — models
carry hand-written `fromJson`, there is no local database, and navigation is
`Navigator.push`. Push notifications are blocked on Firebase credentials
(`docs/OVERNIGHT_LOG.md` § Needs you 3).

## Running it

```bash
flutter pub get
flutter run --dart-define=API_URL=http://127.0.0.1:3000
```

`127.0.0.1` reaches the host from the iOS simulator. A real Android device needs the host's
LAN address; the Android emulator needs `10.0.2.2`.

**A release build must pass `--dart-define=API_URL`.** Without it the binary points at
loopback, and the app refuses to start rather than shipping and reporting "no connection"
to every supporter.

## Screenshots and RTL

```bash
flutter drive --dart-define=LOCALE_OVERRIDE=ar \
  --driver=test_driver/integration_test.dart \
  --target=integration_test/rtl_sweep_test.dart -d <simulator-id>
```

The **design-system showcase screen is built before any feature UI** — design sign-off
happens against it, because fixing the system after twenty screens is how design systems
die. See `docs/DESIGN_SYSTEM.md` §10.
