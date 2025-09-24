import SwiftUI
import FirebaseCore
import FacebookCore
import GoogleSignIn

// MARK: - AppDelegate for Firebase + Facebook + Google
class AppDelegate: NSObject, UIApplicationDelegate {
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
        ApplicationDelegate.shared.application(
            application,
            didFinishLaunchingWithOptions: launchOptions
        )

        return true
    }

    // URL handlers (Google first, then Facebook)
    func application(
        _ app: UIApplication,
        open url: URL,
        options: [UIApplication.OpenURLOptionsKey : Any] = [:]
    ) -> Bool {
        if GIDSignIn.sharedInstance.handle(url) { return true }
        return ApplicationDelegate.shared.application(app, open: url, options: options)
    }
}

// MARK: - Main App
@main
struct BneiSakhninApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) var delegate
    @AppStorage("appLanguage") private var appLanguage: String = "en"

    init() {
        let savedLanguage = UserDefaults.standard.string(forKey: "appLanguage") ?? "en"
        Bundle.setLanguage(savedLanguage)
    }

    var body: some Scene {
        WindowGroup {
            RootView()
                .environment(\.locale, Locale(identifier: appLanguage))
                .environment(
                    \.layoutDirection,
                    isRTLLanguage(Locale(identifier: appLanguage)) ? .rightToLeft : .leftToRight
                )
                .id(appLanguage)
        }
    }

    private func isRTLLanguage(_ locale: Locale) -> Bool {
        guard let code = locale.languageCode else { return false }
        return code == "ar" || code == "he"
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
