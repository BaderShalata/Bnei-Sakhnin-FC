import SwiftUI

import Inject

struct MainView: View {
    @ObserveInjection var inject
    @State private var navigateToHome = false

    var body: some View {
        NavigationStack {
            ZStack {
                Color.white.ignoresSafeArea() // White background

                VStack {
                    Spacer()

                    // Sakhnin Logo
                    Image("Sakhnin")
                        .resizable()
                        .aspectRatio(contentMode: .fit)
                        .frame(width: 400, height: 400)

                    Spacer()

                    // Sponsors placed slightly higher from bottom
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
                    .padding(.bottom, 120) // Lift sponsors up from the bottom
                }

                // Invisible NavigationLink triggered programmatically after delay
                NavigationLink(destination: MainView1().navigationBarBackButtonHidden(true), isActive: $navigateToHome) {
                    EmptyView()
                }
            }
            .onAppear {
                DispatchQueue.main.asyncAfter(deadline: .now() + 2) {
                    withAnimation {
                        navigateToHome = true
                    }
                }
            }
        }
    }
}


struct MainView_Previews: PreviewProvider {
    static var previews: some View {
        MainView()
    }
}
