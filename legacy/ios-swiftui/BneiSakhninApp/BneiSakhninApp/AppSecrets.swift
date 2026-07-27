import Foundation

/// Build-time configuration read from `Info.plist`, populated from `.xcconfig`.
///
/// Phase 0.5 — Containment. See `docs/CURRENT_STATE_AUDIT.md` §9.1.
///
/// The API-Sports key was previously hardcoded in four source files and is present
/// in git history (commits `4629af5`, `9e2c9ef`, `c6df956`). That key must be treated
/// as compromised and rotated at the provider.
///
/// The replacement key is supplied per-developer via `Config/Local.user.xcconfig`,
/// which is git-ignored. It is never committed.
///
/// **This is containment, not a fix.** Any key shipped inside a mobile binary can be
/// extracted from the `.ipa`. The real remedy is Phase 2, where all football-data
/// requests move behind the backend API and the mobile app stops holding a provider
/// key at all. See `docs/ARCHITECTURE.md` §9.
enum AppSecrets {

    /// API-Sports (api-football) key.
    ///
    /// Returns `nil` when unconfigured, so callers surface a real error rather than
    /// sending an unauthenticated request and rendering a silently empty screen.
    static var footballAPIKey: String? {
        guard
            let value = Bundle.main.object(forInfoDictionaryKey: "FOOTBALL_API_KEY") as? String,
            !value.isEmpty,
            value != "$(FOOTBALL_API_KEY)"
        else {
            assertionFailure(
                """
                FOOTBALL_API_KEY is not configured.

                Copy Config/Local.user.xcconfig.sample to Config/Local.user.xcconfig
                and set FOOTBALL_API_KEY to the current API-Sports key.

                Config/Local.user.xcconfig is git-ignored and must never be committed.
                """
            )
            return nil
        }
        return value
    }

    /// Host header required by the API-Sports v3 endpoints.
    static let footballAPIHost = "v3.football.api-sports.io"
}
