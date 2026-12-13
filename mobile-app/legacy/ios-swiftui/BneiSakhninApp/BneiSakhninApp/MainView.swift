import SwiftUI
import Inject

struct MainView: View {
    @ObserveInjection var inject
    @State private var navigateToHome = false
    @State private var didConfigureNotifications = false   // ← add

    var body: some View {
        NavigationStack {
            ZStack {
                Color.white.ignoresSafeArea()

                VStack {
                    Spacer()
                    Image("Sakhnin")
                        .resizable()
                        .aspectRatio(contentMode: .fit)
                        .frame(width: 400, height: 400)
                    Spacer()
                    HStack(spacing: 0) {
                        Image("white")
                            .resizable()
                            .aspectRatio(contentMode: .fit)
                            .frame(width: 150, height: 70)
                        Image("waleed")
                            .resizable()
                            .aspectRatio(contentMode: .fit)
                            .frame(width: 150, height: 70)
                    }
                    .padding(.bottom, 120)
                }

                NavigationLink(destination: MainView1().navigationBarBackButtonHidden(true),
                               isActive: $navigateToHome) { EmptyView() }
            }
            .onAppear {
                // ✅ Configure notifications exactly once
                if !didConfigureNotifications {
                    didConfigureNotifications = true
                    NotificationManager.shared.configure()

//                    // ⬇️ Optional: quick test (fires in 10s). Remove when done.
//                     NotificationManager.shared.resetMatchReminder()
//                     NotificationManager.shared.scheduleTestMatch(in: 10)
                }

                // Your existing splash → home transition
                DispatchQueue.main.asyncAfter(deadline: .now() + 2) {
                    withAnimation { navigateToHome = true }
                }
            }
        }
    }
}
