import SwiftUI

struct MoreMenuView: View {
    @Binding var showMenu: Bool
    var isAdmin: Bool = false

    // menu items with destinations — use AnyView if destination types vary
    var menuItems: [(title: String, systemImage: String, destination: AnyView)] = [
        (title: "Settings", systemImage: "gearshape.fill", destination: AnyView(SettingsView())),
        (title: "Notifications", systemImage: "bell.fill", destination: AnyView(NotificationsView())),
        (title: "Fan Page", systemImage: "person.3.fill", destination: AnyView(FanPageView())),
        (title: "Tickets", systemImage: "ticket.fill", destination: AnyView(TicketsView())),
        (title: "Sakhnin Junior", systemImage: "star.fill", destination: AnyView(SakhninJuniorView()))
    ]

    var body: some View {
        ZStack {
            // background dim
            Color.black.opacity(0.4)
                .ignoresSafeArea()
                .onTapGesture {
                    withAnimation { showMenu = false }
                }

            // menu card
            VStack(spacing: 16) {
                Spacer()

                VStack(spacing: 12) {
                    ForEach(0..<menuItems.count, id: \.self) { idx in
                        let item = menuItems[idx]
                        NavigationLink(destination: item.destination) {
                            HStack(spacing: 12) {
                                Image(systemName: item.systemImage)
                                    .font(.system(size: 18))
                                    .frame(width: 28)
                                    .foregroundColor(Color("RedSakh"))

                                Text(item.title)
                                    .foregroundColor(.primary)

                                Spacer()

                                Image(systemName: "chevron.right")
                                    .foregroundColor(.gray)
                            }
                            .padding()
                            .background(Color.white)
                            .cornerRadius(12)
                            .shadow(color: Color.black.opacity(0.08), radius: 4, x: 0, y: 2)
                        }
                    }

                    // Admin-specific entry
                    if isAdmin {
                        Divider().padding(.vertical, 6)
                        NavigationLink(destination: AdminDashboardView()) {
                            HStack {
                                Image(systemName: "hammer.fill")
                                    .frame(width: 28)
                                    .foregroundColor(.red)
                                Text("Admin Dashboard")
                                    .foregroundColor(.red)
                                Spacer()
                                Image(systemName: "chevron.right")
                                    .foregroundColor(.gray)
                            }
                            .padding()
                            .background(Color.white)
                            .cornerRadius(12)
                            .shadow(color: Color.black.opacity(0.08), radius: 4, x: 0, y: 2)
                        }
                    }
                }
                .padding(.horizontal, 20)
                .padding(.vertical, 18)
                .background(Color(UIColor.systemGray6))
                .cornerRadius(20)
                .padding(.horizontal, 20)

                Button(action: {
                    withAnimation { showMenu = false }
                }) {
                    Text("Close")
                        .fontWeight(.semibold)
                        .frame(maxWidth: .infinity)
                        .frame(height: 44)
                        .background(Color("RedSakh"))
                        .foregroundColor(.white)
                        .cornerRadius(12)
                        .padding(.horizontal, 40)
                }
                .padding(.bottom, 40)
            }
            .transition(.move(edge: .bottom))
        }
    }
}

// MARK: - Preview
struct MoreMenuView_Previews: PreviewProvider {
    static var previews: some View {
        NavigationStack {
            MoreMenuView(showMenu: .constant(true), isAdmin: true)
        }
    }
}

