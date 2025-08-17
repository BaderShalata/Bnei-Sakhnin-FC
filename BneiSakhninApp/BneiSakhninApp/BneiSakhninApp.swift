import SwiftUI
import FirebaseCore
import AuthenticationServices

// MARK: - AppDelegate for Firebase
class AppDelegate: NSObject, UIApplicationDelegate {
    func application(_ application: UIApplication,
                     didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey : Any]? = nil) -> Bool {
        FirebaseApp.configure()
        return true
    }
}

// MARK: - Main App
@main
struct BneiSakhninApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) var delegate
    @AppStorage("appLanguage") private var appLanguage: String = "en"
    
    init() {
        // Load saved language or default to English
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
                .id(appLanguage) // Force reload on language change
        }
    }
    
    private func isRTLLanguage(_ locale: Locale) -> Bool {
        guard let code = locale.languageCode else { return false }
        return code == "ar" || code == "he"
    }
}

// MARK: - RootView that reloads MainView
struct RootView: View {
    @AppStorage("appLanguage") private var appLanguage: String = "en"
    
    var body: some View {
        NavigationStack {
            MainView()
                .navigationBarBackButtonHidden(true)
        }
        .id(appLanguage) // Rebuild view when language changes
    }
}
