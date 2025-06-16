import SwiftUI

struct More: View {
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
    }
}
struct More_Previews: PreviewProvider {
    static var previews: some View {
        More()
    }
}
struct SettingsView: View {
    var body: some View {
        Text("Settings Page")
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
