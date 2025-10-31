import SwiftUI
import FirebaseCore
import FacebookCore
import GoogleSignIn
import UserNotifications

// MARK: - AppDelegate for Firebase + Facebook + Google + Notifications
class AppDelegate: NSObject, UIApplicationDelegate, UNUserNotificationCenterDelegate {

    func application(
        _ application: UIApplication,
        didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey : Any]? = nil
    ) -> Bool {
        // Firebase
        FirebaseApp.configure()

        // Google Sign-In config (from GoogleService-Info.plist via Firebase)
        if let clientID = FirebaseApp.app()?.options.clientID {
            GIDSignIn.sharedInstance.configuration = GIDConfiguration(clientID: clientID)
        }

        // Facebook
        ApplicationDelegate.shared.application(application, didFinishLaunchingWithOptions: launchOptions)

        // 🔔 Local notifications: set delegate so alerts show in foreground
        let center = UNUserNotificationCenter.current()
        center.delegate = self

        // (Optional) Ask for permission early; you also ask elsewhere, this is harmless
        center.requestAuthorization(options: [.alert, .sound, .badge]) { granted, err in
            if let err { print("Notification auth error:", err.localizedDescription) }
            print("Notification permission granted? \(granted)")
        }

        return true
    }

    // Support deep links when app is launched cold via URL (redundant with .onOpenURL but safe)
    func application(_ app: UIApplication, open url: URL,
                     options: [UIApplication.OpenURLOptionsKey : Any] = [:]) -> Bool {
        if GIDSignIn.sharedInstance.handle(url) { return true }
        let handled = ApplicationDelegate.shared.application(app, open: url, options: options)
        return handled
    }

    // Foreground presentation: show banner/list/sound even when app is open
    func userNotificationCenter(_ center: UNUserNotificationCenter,
                                willPresent notification: UNNotification,
                                withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void) {
        completionHandler([.banner, .list, .sound])
    }

    // (Optional) Tap handling when the user opens a delivered notification
    func userNotificationCenter(_ center: UNUserNotificationCenter,
                                didReceive response: UNNotificationResponse,
                                withCompletionHandler completionHandler: @escaping () -> Void) {
        // TODO: Route to a screen if needed (e.g., open profile or notifications center)
        completionHandler()
    }
}

// MARK: - Root SwiftUI App
@main
struct BneiSakhninApp: App {
    // Bridge UIKit AppDelegate
    @UIApplicationDelegateAdaptor(AppDelegate.self) var appDelegate

    // Persisted language preference (keep existing key if you already use one)
    @AppStorage("appLanguage") private var appLanguage: String = Locale.current.identifier

    var body: some Scene {
        WindowGroup {
            RootView()
                .environment(\.locale, Locale(identifier: appLanguage))
                .environment(
                    \.layoutDirection,
                    isRTLLanguage(Locale(identifier: appLanguage)) ? .rightToLeft : .leftToRight
                )
                .id(appLanguage)
                .onOpenURL { url in
                    // Google first
                    if GIDSignIn.sharedInstance.handle(url) { return }
                    // Facebook fallback
                    _ = ApplicationDelegate.shared.application(
                        UIApplication.shared,
                        open: url,
                        options: [:]
                    )
                }
        }
    }

    private func isRTLLanguage(_ locale: Locale) -> Bool {
        guard let langCode = locale.language.languageCode?.identifier.lowercased() else { return false }
        // Common RTL languages
        let rtl = ["ar", "he", "fa", "ur"]
        return rtl.contains(langCode)
    }
}


// MARK: - RootView
struct RootView: View {
    @AppStorage("appLanguage") private var appLanguage: String = "en"

    var body: some View {
        NavigationStack {
            MainView() // or MainView1()
                .navigationBarBackButtonHidden(true)
        }
        .id(appLanguage)
        .onOpenURL { url in
            // Google first
            if GIDSignIn.sharedInstance.handle(url) { return }
            // Facebook fallback
            _ = ApplicationDelegate.shared.application(
                UIApplication.shared,
                open: url,
                options: [:]
            )
        }
    }
}
