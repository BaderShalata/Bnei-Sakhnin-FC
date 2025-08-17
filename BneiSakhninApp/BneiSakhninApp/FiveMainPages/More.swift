import SwiftUI

import SwiftUI

struct More: View {
    @State private var locale = Locale(identifier: UserDefaults.standard.string(forKey: "appLanguage") ?? "en")

    var body: some View {
        NavigationStack {
            List {
                NavigationLink(destination: SettingsView()) {
                    Label("Settings", systemImage: "gear")
                }

                NavigationLink(destination: NotificationsView()) {
                    Label("Notifications", systemImage: "bell")
                }

                NavigationLink(destination: FanPageView()) {
                    Label("Fan Page", systemImage: "person.2.fill")
                }

                NavigationLink(destination: TicketsView()) {
                    Label("Tickets", systemImage: "ticket")
                }

                NavigationLink(destination: SakhninJuniorView()) {
                    Label("Sakhnin Junior", systemImage: "star.fill")
                }
            }
            .navigationTitle("More")
        }
        .environment(\.locale, locale)                             // Set current locale
        .environment(\.layoutDirection, locale.languageCode == "ar" || locale.languageCode == "he" ? .rightToLeft : .leftToRight) // Flip UI
        .id(locale.identifier)                                      // Force reload when locale changes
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
struct SettingsView: View {
    @AppStorage("appLanguage") private var appLanguage: String = "en"
    @State private var selectedLanguage = UserDefaults.standard.string(forKey: "appLanguage") ?? "en"
    
    let languages = ["English", "Arabic", "Hebrew"]
    
    var body: some View {
        Form {
            Section(header: Text("Select Language")) {
                Picker("Language", selection: $selectedLanguage) {
                    ForEach(languages, id: \.self) { lang in
                        Text(lang)
                    }
                }
                .pickerStyle(.inline)
                .onChange(of: selectedLanguage) { newLang in
                    let code = languageCode(for: newLang)
                    Bundle.setLanguage(code)
                    appLanguage = code // <- This triggers the app to reload RootView
                }
            }
        }
        .navigationTitle("Choose Language")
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


struct NotificationsView: View {
    var body: some View {
        Text("Notifications Page")
    }
}

struct FanPageView: View {
    @State private var showContent = false

    var body: some View {
        ZStack {
            if showContent {
                // Actual fan page content
                VStack {
                    Text("Fan Page")
                        .font(.largeTitle)
                        .padding()
                    // Add more content here
                }
            } else {
                // Temporary splash image
                Image("FansBg")
                    .resizable()
                    .scaledToFill()
                    .ignoresSafeArea()
            }
        }
        .onAppear {
            // Show the image for 2 seconds, then show content
            DispatchQueue.main.asyncAfter(deadline: .now() + 2) {
                withAnimation {
                    showContent = true
                }
            }
        }
    }
}

struct TicketsView: View {
    var body: some View {
        Text("Tickets Page")
    }
}

struct SakhninJuniorView: View {
    var body: some View {
        Text("Sakhnin Junior Page")
    }
}
