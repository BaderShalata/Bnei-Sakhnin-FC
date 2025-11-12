import SwiftUI

struct More: View {
    @State private var locale = Locale(identifier: UserDefaults.standard.string(forKey: "appLanguage") ?? "en")
    
    var body: some View {
        NavigationStack {
            List {
                NavigationLink(destination: SettingsView()) {
                    Label(NSLocalizedString("Settings", comment: ""), systemImage: "gear")
                }
                
                NavigationLink(destination: NotificationsView()) {
                    Label(NSLocalizedString("Notifications", comment: ""), systemImage: "bell")
                }
                
                NavigationLink(destination: FanPageView()) {
                    Label(NSLocalizedString("Fan Page", comment: ""), systemImage: "person.2.fill")
                }
                
                NavigationLink(destination: TicketsView()) {
                    Label(NSLocalizedString("Tickets", comment: ""), systemImage: "ticket")
                }
                
                NavigationLink(destination: SakhninJuniorView()) {
                    Label(NSLocalizedString("Sakhnin Junior", comment: ""), systemImage: "star.fill")
                }
            }
            .navigationTitle(NSLocalizedString("More", comment: ""))
        }
        // 👇 move these modifiers *inside the body*, not outside
        .environment(\.locale, locale)
        .environment(\.layoutDirection,
                     locale.languageCode == "ar" || locale.languageCode == "he"
                     ? .rightToLeft : .leftToRight)
        .id(locale.identifier)
        .onReceive(NotificationCenter.default.publisher(for: NSNotification.Name("languageChanged"))) { _ in
            locale = Locale(identifier: UserDefaults.standard.string(forKey: "appLanguage") ?? "en")
        }
    }
}

struct More_Previews: PreviewProvider {
    static var previews: some View {
        More()
    }
}

// MARK: - SettingsView
struct SettingsView: View {
    @AppStorage("appLanguage") private var appLanguage: String = "en"
    @State private var selectedLanguage = UserDefaults.standard.string(forKey: "appLanguage") ?? "en"
    
    let languages = ["English", "Arabic", "Hebrew"]
    
    var body: some View {
        Form {
            Section(header: Text(NSLocalizedString("Select Language", comment: ""))) {
                Picker(NSLocalizedString("Language", comment: ""), selection: $selectedLanguage) {
                    ForEach(languages, id: \.self) { lang in
                        Text(lang)
                    }
                }
                .pickerStyle(.inline)
                .onChange(of: selectedLanguage) { newLang in
                    let code = languageCode(for: newLang)
                    Bundle.setLanguage(code)
                    appLanguage = code
                }
            }
        }
        .navigationTitle(NSLocalizedString("Settings", comment: ""))
    }
    
    func languageCode(for lang: String) -> String {
        switch lang {
        case "English": return "en"
        case "Arabic": return "ar"
        case "Hebrew": return "he"
        default: return "en"
        }
    }
}

// MARK: - Other Pages
struct NotificationsView: View {
    var body: some View {
        Text(NSLocalizedString("Notifications Page", comment: ""))
    }
}

struct FanPageView: View {
    @State private var showContent = false

    var body: some View {
        ZStack {
            if showContent {
                VStack {
                    Text(NSLocalizedString("Fan Page", comment: ""))
                        .font(.largeTitle)
                        .padding()
                }
            } else {
                Image("FansBg")
                    .resizable()
                    .scaledToFill()
                    .ignoresSafeArea()
            }
        }
        .onAppear {
            DispatchQueue.main.asyncAfter(deadline: .now() + 2) {
                withAnimation { showContent = true }
            }
        }
    }
}

struct TicketsView: View {
    var body: some View {
        Text(NSLocalizedString("Tickets Page", comment: ""))
    }
}

struct SakhninJuniorView: View {
    var body: some View {
        Text(NSLocalizedString("Sakhnin Junior Page", comment: ""))
    }
}
