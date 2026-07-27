import SwiftUI
import Inject
import FirebaseAuth

struct MainView1: View {
    @ObserveInjection var inject
    @State private var selectedTab = 0
    @State private var showMoreMenu = false
    @State private var showSearch = false
    @State private var searchText = ""

    var isAdmin: Bool

    @State private var isLoggedIn = Auth.auth().currentUser != nil
    @State private var authHandle: AuthStateDidChangeListenerHandle?

    init(isAdmin: Bool = false) {
        self.isAdmin = isAdmin
        UITabBar.appearance().unselectedItemTintColor = UIColor(Color("RedSakh1"))
    }

    var body: some View {
        NavigationStack {
            ZStack(alignment: .topTrailing) {
                VStack(spacing: 0) {

                    // 🔝 TOP BAR
                    HStack {
                        Spacer()

                        // 🔍 Search
                        if showSearch {
                            TextField("Search", text: $searchText)
                                .textFieldStyle(RoundedBorderTextFieldStyle())
                                .frame(width: 160)
                                .padding(.trailing, 4)
                        }

                        Button(action: {
                            withAnimation {
                                showSearch.toggle()
                                if !showSearch { searchText = "" }
                            }
                        }) {
                            Image(systemName: "magnifyingglass")
                                .resizable()
                                .frame(width: 20, height: 20)
                                .foregroundColor(Color("RedSakh"))
                                .padding(6)
                                .background(Color.white)
                                .clipShape(Circle())
                                .shadow(radius: 1)
                        }

                        // 👜 BAG (new!)
                        NavigationLink(destination: BagView()) {
                            Image(systemName: "bag.fill")
                                .resizable()
                                .frame(width: 22, height: 22)
                                .foregroundColor(Color("RedSakh"))
                                .padding(6)
                                .background(Color.white)
                                .clipShape(Circle())
                                .shadow(radius: 1)
                        }
                        .padding(.leading, 4)

                        // 👤 PROFILE
                        NavigationLink(
                            destination: isLoggedIn ? AnyView(ProfileDetails()) : AnyView(SignInView())
                        ) {
                            Image(systemName: "person.crop.circle.fill")
                                .resizable()
                                .frame(width: 24, height: 24)
                                .foregroundColor(Color("RedSakh"))
                                .padding(6)
                                .background(Color.white)
                                .clipShape(Circle())
                                .shadow(radius: 1)
                        }
                    }
                    .padding(.top, 8)
                    .padding(.horizontal, 16)
                    .padding(.vertical, 8)
                    .frame(maxWidth: .infinity)
                    .background(Color("RedSakh"))

                    // 🔻 TAB BAR
                    ZStack {
                        TabView(selection: $selectedTab) {
                            Home()
                                .tabItem { Image(systemName: "house.fill"); Text("Home") }
                                .tag(0)

                            Fixtures()
                                .tabItem { Image(systemName: "calendar.circle.fill"); Text("Fixtures") }
                                .tag(1)

                            Videos()
                                .tabItem { Image(systemName: "video"); Text("Videos") }
                                .tag(2)

                            Shop()
                                .tabItem { Image(systemName: "basket.fill"); Text("Shop") }
                                .tag(3)

                            Text("")
                                .tabItem { Image(systemName: "plus"); Text("More") }
                                .tag(4)
                        }
                        .onChange(of: selectedTab) { newValue in
                            if newValue == 4 {
                                selectedTab = 0
                                showMoreMenu = true
                            }
                        }

                        if showMoreMenu {
                            MoreMenuView(showMenu: $showMoreMenu, isAdmin: isAdmin)
                                .transition(.move(edge: .bottom))
                        }
                    }
                }
            }
            .onAppear {
                UITabBar.appearance().backgroundColor = UIColor(Color("RedSakh"))
                if authHandle == nil {
                    authHandle = Auth.auth().addStateDidChangeListener { _, user in
                        withAnimation { isLoggedIn = (user != nil) }
                    }
                }
            }
            .onDisappear {
                if let h = authHandle {
                    Auth.auth().removeStateDidChangeListener(h)
                    authHandle = nil
                }
            }
            .tint(.white)
        }
        .enableInjection()
    }
}
