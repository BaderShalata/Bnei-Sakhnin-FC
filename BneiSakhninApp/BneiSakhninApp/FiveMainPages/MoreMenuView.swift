import SwiftUI

// MARK: - Model for Menu Item
struct MoreMenuItem: Identifiable {
    let id = UUID()
    let titleKey: LocalizedStringKey
    let icon: String
    let destination: AnyView
}

// MARK: - MoreMenuView
struct MoreMenuView: View {
    @Binding var showMenu: Bool

    // Computed property so it always reads current localization
    var menuItems: [MoreMenuItem] {
        [
            MoreMenuItem(titleKey: "Settings", icon: "gearshape.fill", destination: AnyView(SettingsView())),
            MoreMenuItem(titleKey: "Notifications", icon: "bell.fill", destination: AnyView(NotificationsView())),
            MoreMenuItem(titleKey: "Fan Page", icon: "person.3.fill", destination: AnyView(FanPageView())),
            MoreMenuItem(titleKey: "Tickets", icon: "ticket.fill", destination: AnyView(TicketsView())),
            MoreMenuItem(titleKey: "Sakhnin Junior", icon: "person.fill", destination: AnyView(SakhninJuniorView()))
        ]
    }

    var body: some View {
        ZStack {
            Color.black.opacity(0.4)
                .ignoresSafeArea()
                .onTapGesture {
                    withAnimation {
                        showMenu = false
                    }
                }

            VStack(spacing: 24) {
                Spacer()

                VStack(spacing: 16) {
                    ForEach(menuItems) { item in
                        NavigationLink(destination: item.destination) {
                            HStack(spacing: 16) {
                                Image(systemName: item.icon)
                                    .foregroundColor(Color("RedSakh"))
                                    .font(.system(size: 20))
                                    .frame(width: 30)

                                Text(item.titleKey) // SwiftUI updates automatically
                                    .foregroundColor(.black)
                                    .font(.system(size: 16, weight: .medium))

                                Spacer()
                            }
                            .padding()
                            .background(Color.white)
                            .cornerRadius(16)
                            .shadow(color: .gray.opacity(0.2), radius: 4, x: 0, y: 2)
                        }
                    }
                }
                .padding()
                .background(Color.red.opacity(0.05))
                .cornerRadius(24)
                .padding(.horizontal)

                Button(action: {
                    withAnimation {
                        showMenu = false
                    }
                }) {
                    Text(LocalizedStringKey("Close"))
                        .foregroundColor(.white)
                        .fontWeight(.semibold)
                        .frame(width: 120, height: 44)
                        .background(Color("RedSakh"))
                        .cornerRadius(12)
                }
                .padding(.bottom, 40)

                Spacer()
            }
        }
    }
}

// MARK: - Preview
struct MoreMenuView_Previews: PreviewProvider {
    static var previews: some View {
        NavigationStack {
            MoreMenuView(showMenu: .constant(true))
        }
    }
}
