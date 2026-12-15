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

## Social sign-in (Apple and Google)

"Continue with Apple" and "Continue with Google" sit under the email form on the sign-in and
register screens. Firebase Auth is used **only** as the upstream identity provider
(`docs/ARCHITECTURE.md` §8.1, ADR-005): the app signs in to Firebase with the provider,
exchanges the Firebase ID token once at `POST /api/v1/auth/social` for the API's own tokens,
stores them exactly as email sign-in does, and signs out of Firebase straight away. Signing
out of the app also signs out of Google.

**The app builds and runs without any of this configured.** There is no
`google-services.json`, no `GoogleService-Info.plist` and no google-services Gradle plugin —
the Firebase settings come from `--dart-define` values instead, and Firebase starts only when
a button is tapped. Without the values the buttons still show, and tapping one says that
signing in that way is not available in this version yet.

Code: `lib/features/auth/data/social_sign_in.dart` (types, API error mapping),
`firebase_social_identity.dart` (Firebase, Google, Apple), and
`lib/features/auth/presentation/social_sign_in_buttons.dart` with the two marks in
`social_brand_marks.dart`, painted from the providers' official artwork.

### Build values

Every value below comes from the Firebase console for the `bnei-sakhnin` project, under
Project settings → General → Your apps, or from the two configuration files it offers for
download (which are read for their values only, never added to the project).

| `--dart-define`                | Needed for        | Where it comes from                                                                                                                                                                |
| ------------------------------ | ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `FIREBASE_PROJECT_ID`          | everything        | Project ID (`bnei-sakhnin`). The API needs the same value as its own `FIREBASE_PROJECT_ID`, or it answers `SOCIAL_SIGN_IN_UNAVAILABLE`.                                            |
| `FIREBASE_MESSAGING_SENDER_ID` | everything        | Project number (Cloud Messaging → Sender ID).                                                                                                                                      |
| `FIREBASE_ANDROID_APP_ID`      | Android           | The Android app's App ID, `1:…:android:…` (`mobilesdk_app_id` in `google-services.json`).                                                                                          |
| `FIREBASE_ANDROID_API_KEY`     | Android           | `current_key` in `google-services.json`.                                                                                                                                           |
| `FIREBASE_IOS_APP_ID`          | iOS               | The iOS app's App ID, `1:…:ios:…` (`GOOGLE_APP_ID` in `GoogleService-Info.plist`).                                                                                                 |
| `FIREBASE_IOS_API_KEY`         | iOS               | `API_KEY` in `GoogleService-Info.plist`.                                                                                                                                           |
| `FIREBASE_API_KEY`             | fallback          | Used on a platform whose own key above is not given.                                                                                                                               |
| `FIREBASE_IOS_CLIENT_ID`       | Google on iOS     | `CLIENT_ID` in `GoogleService-Info.plist`.                                                                                                                                         |
| `GOOGLE_SERVER_CLIENT_ID`      | Google on Android | The **web** OAuth client: the `oauth_client` with `client_type: 3` in `google-services.json`, or Authentication → Sign-in method → Google → Web SDK configuration → Web client ID. |

Apple needs only the Firebase values for the platform; Google also needs its client id. Keep
the values in a JSON file outside the repository and pass it whole:

```bash
flutter run --dart-define=API_URL=http://10.0.2.2:3000 \
  --dart-define-from-file=/path/outside/the/repo/firebase-defines.json
```

### Firebase console (the club)

1. Register the apps: Android package **`com.sakhninfc.sakhnin_mobile`** (with an underscore —
   that is the `applicationId`) and iOS bundle **`com.sakhninfc.sakhninMobile`**.
2. Authentication → Sign-in method: enable **Google**, and enable **Apple**.
3. Android: add the **SHA-1 and SHA-256** fingerprints of every key that signs the app —
   the debug keystore (`cd android && ./gradlew signingReport`, or
   `keytool -list -v -keystore ~/.android/debug.keystore -alias androiddebugkey -storepass android`),
   the upload key, and the Play App Signing key from Play Console → App integrity. A missing
   fingerprint makes the Google sheet close by itself straight after an account is chosen,
   which Android reports as a cancellation, so the app shows nothing.
4. Apple on Android runs through Firebase's web flow and needs an **Apple Services ID**. In
   the Apple Developer account: Identifiers → Services IDs → new (for example
   `com.sakhninfc.signin`), enable Sign in with Apple, configure it with the iOS App ID as
   primary, domain `bnei-sakhnin.firebaseapp.com` and return URL
   `https://bnei-sakhnin.firebaseapp.com/__/auth/handler`. Then Keys → new key with Sign in
   with Apple enabled. In the Firebase Apple provider, fill in the Services ID, the Apple
   Team ID, the Key ID and the private key (OAuth code flow configuration). iOS itself uses
   the native sheet and needs none of this.

### iOS (the club's Apple team, on a Mac)

None of this can be built or checked on Windows, and signing and entitlements were left
untouched on purpose.

1. The deployment target is **iOS 15.0** — the minimum firebase_auth 7, firebase_core 5 and
   google_sign_in_ios 6.4 declare. Every iPhone that ran iOS 13 also runs iOS 15.
2. Apple Developer → Identifiers → App ID `com.sakhninfc.sakhninMobile` → enable **Sign in
   with Apple**. Then in Xcode, Runner target → Signing & Capabilities → **+ Capability →
   Sign in with Apple**, which creates `Runner.entitlements` with
   `com.apple.developer.applesignin`.
3. **Required before `FIREBASE_IOS_CLIENT_ID` is passed to any build:** Runner target →
   Info → **URL Types → +**, URL Schemes = the `REVERSED_CLIENT_ID` from
   `GoogleService-Info.plist` (`com.googleusercontent.apps.…` — the client id with its
   dot-separated parts reversed). Google's sign-in sheet returns to the app through it.
   Google's iOS SDK does not fail politely without it: it raises a native exception the
   moment the button is tapped and the app closes. The app now checks the built
   `Info.plist` for the scheme before calling the SDK and, if it is missing, reports Google
   as not available in this version instead of crashing — but that only turns a crash
   into a disabled sign-in. The scheme and the client id go in together, or neither does.
4. Build with the iOS values above, including `FIREBASE_IOS_CLIENT_ID`. Then tap
   **Continue with Google** once on a device: the Google sheet should open. "Not available
   in this version" means step 3 is missing or names a different client.

### Android

Nothing to change in Gradle: the google-services plugin is deliberately not applied. Pass
the Android values above, and make sure the fingerprints in step 3 match the key the build
is signed with. `minSdk` is Flutter's default of 24, which is what Firebase's Android SDK
now requires.

### What the supporter sees when something is missing

- _"…isn't available in this version of the app yet"_ — this build was compiled without
  the values for that provider.
- _"…isn't available yet"_ — the API has no `FIREBASE_PROJECT_ID`, or the provider is
  switched off or misconfigured in the Firebase console.
- Nothing at all after closing the sheet — a cancellation, deliberately silent. On Android it
  can also be a fingerprint or client id mismatch (Firebase console, step 3).

## Club admin (staff)

Staff manage **news, the shop and BSTV** (the club's videos) from the phone: Account →
**Club admin**. The row appears only for an account whose `/auth/me` permissions include
`article.read` (news, videos) or `product.manage` (shop), and the API checks the same
permissions on every call, so hiding the row is a convenience rather than the control. Match
day, tickets, polls and moderation stay in the web admin (`apps/admin`).

- **News** — write in Arabic, Hebrew and/or English, add a cover photo, pick a category,
  feature it, then **Publish** (saves first) or **Unpublish**; archive from the ⋮ menu.
- **Shop** — name and description per language, photo, shop-window price, category. Once
  saved: add sizes (stock code, price, opening stock), edit a size's price or take it off
  sale, update stock (received / counted / returned — always a change, never a new total),
  then **Put on sale**.
- **BSTV** (the club's videos) — an `https://` link to an MP4 file or HLS stream, which the
  app plays natively, or to a YouTube video, which it plays in YouTube's embedded player, as
  it does the club website's highlights; titles per language, a thumbnail. Leave the length
  empty and it is read from a file or a stream on save; a YouTube video has no file to read
  it from, so it is saved without one. Publish, unpublish, delete.

Create the first administrator with the API's script (the seed creates no users):

```bash
ADMIN_PASSWORD='…at least 12 characters…' \
  npm run create-admin -w @sakhnin/api -- --email admin@example.test --role super_admin
```

Photos go straight from the phone to object storage on a link the API signs for
`S3_ENDPOINT`. Locally that is `http://localhost:9000`, which the iOS simulator can reach
and a real phone cannot — on a device, point `S3_ENDPOINT` at an address the phone can
reach.

## Screenshots and RTL

```bash
flutter drive --dart-define=LOCALE_OVERRIDE=ar \
  --driver=test_driver/integration_test.dart \
  --target=integration_test/rtl_sweep_test.dart -d <simulator-id>
```

The **design-system showcase screen is built before any feature UI** — design sign-off
happens against it, because fixing the system after twenty screens is how design systems
die. See `docs/DESIGN_SYSTEM.md` §10.
