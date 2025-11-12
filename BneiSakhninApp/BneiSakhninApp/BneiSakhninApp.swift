import SwiftUI
import FirebaseCore
import FacebookCore
import GoogleSignIn
import UserNotifications
import FirebaseFirestore   // 👈 Added for Firestore admin bootstrap

// MARK: - AppDelegate for Firebase + Facebook + Google + Notifications
class AppDelegate: NSObject, UIApplicationDelegate, UNUserNotificationCenterDelegate {

    func application(
        _ application: UIApplication,
        didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey : Any]? = nil
    ) -> Bool {
        // Firebase
        FirebaseApp.configure()

        // ✅ Ensure default admin exists
        ensureDefaultAdmin()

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

    // ✅ Helper: automatically ensures at least one admin exists
    private func ensureDefaultAdmin() {
        let db = Firestore.firestore()
        let defaultAdmin = "bnei.sakhnin.91@gmail.com"

        db.collection("adminEmails").getDocuments { snapshot, error in
            if let error = error {
                print("⚠️ Failed to check adminEmails:", error.localizedDescription)
                return
            }

            if let snapshot = snapshot, snapshot.documents.isEmpty {
                print("🚀 No admins found — creating default admin:", defaultAdmin)
                db.collection("adminEmails").document(defaultAdmin).setData([
                    "createdAt": Timestamp(date: Date())
                ]) { err in
                    if let err = err {
                        print("❌ Failed to add default admin:", err.localizedDescription)
                    } else {
                        print("✅ Default admin added successfully:", defaultAdmin)
                    }
                }
            } else {
                print("ℹ️ Admin list already exists — skipping bootstrap")
            }
        }
    }

    // Support deep links when app is launched cold via URL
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

    // Tap handling for notifications
    func userNotificationCenter(_ center: UNUserNotificationCenter,
                                didReceive response: UNNotificationResponse,
                                withCompletionHandler completionHandler: @escaping () -> Void) {
        completionHandler()
    }
}

// MARK: - Root SwiftUI App
@main
struct BneiSakhninApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) var appDelegate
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
                    if GIDSignIn.sharedInstance.handle(url) { return }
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
        let rtl = ["ar", "he", "fa", "ur"]
        return rtl.contains(langCode)
    }
}

// MARK: - RootView
struct RootView: View {
    @AppStorage("appLanguage") private var appLanguage: String = "en"

    var body: some View {
        NavigationStack {
            MainView() // 👈 or MainView depending on your project
                .navigationBarBackButtonHidden(true)
        }
        .id(appLanguage)
        .onOpenURL { url in
            if GIDSignIn.sharedInstance.handle(url) { return }
            _ = ApplicationDelegate.shared.application(
                UIApplication.shared,
                open: url,
                options: [:]
            )
        }
    }
}
