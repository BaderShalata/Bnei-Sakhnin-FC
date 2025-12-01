import SwiftUI
import FirebaseFirestore

struct Home: View {
    @StateObject private var fixturesVM = FixturesViewModel() // For next match
    @State private var showMoreMenu = false
    @State private var news: [AdminItem] = []
    @State private var isLoadingNews = true

    var body: some View {
        NavigationView {
            ScrollView {
                VStack(spacing: 16) {
                    
                    // MARK: - NEWS SECTION
                VStack(spacing: 8) {

                    // ---------------------------------------------------------
                    // MARK: - NEXT FIXTURE COUNTDOWN (TOP OF HOME)
                    // ---------------------------------------------------------
                    if let nextMatch = fixturesVM.nextFixture,
                       let matchDate = ISO8601DateFormatter().date(from: nextMatch.fixture.date) {

                        VStack(spacing: 4) {
                            CountdownView(targetDate: matchDate)

                            Text("\(nextMatch.teams.home.name) vs \(nextMatch.teams.away.name)")
                                .font(.headline)
                        }
                    } else {
                        ProgressView("Loading next match...")
                    }

                    Divider().padding(.vertical, 10)

                    // ---------------------------------------------------------
                    // MARK: - NEWS SECTION
                    // ---------------------------------------------------------
                    if isLoadingNews {
                        ProgressView("Loading news...")
                            .padding(.top, 20)

                    } else if news.isEmpty {
                        Text("No news yet.")
                            .foregroundColor(.gray)
                            .padding(.top, 20)

                    } else {

                        VStack(spacing: 25) {

                            // 🔥 Featured top card
                            NavigationLink(destination: ItemDetailView(item: news.first!)) {
                                FeaturedNewsCardView(item: news.first!)
                            }

                            // 🔥 Remaining news in vertical list
                            LazyVStack(spacing: 18) {
                                ForEach(news.dropFirst()) { item in
                                    NavigationLink(destination: ItemDetailView(item: item)) {
                                        SmallNewsCardView(item: item)
                                    }
                                    .buttonStyle(.plain)
                                }
                            }
                            .padding(.horizontal)
                        }
                    }


                    Divider().padding(.vertical, 10)

                    // MARK: - STANDINGS
                    if vm.standings.isEmpty {
                        ProgressView("Loading Standings...")
                            .task {
                                await vm.fetchStandings()
                            }
                            .padding(.top, 20)
                    } else {
                        standingsSection
                    }
                }
            }
            .refreshable {
                        fetchNews()
                        Task { await vm.fetchStandings() }
                    }
            .navigationTitle("Home")
            .toolbar {
                ToolbarItem(placement: .navigationBarTrailing) {
                    Button(action: { showMoreMenu = true }) {
                        Image(systemName: "ellipsis.circle")
                    }
                }
            }
            .onAppear { fetchNews() }
        }
    }

    // MARK: - FETCH NEWS
            .task {
                await fixturesVM.fetchFixtures()   // Fetch for countdown
                fetchNews()
            }
        }
    }

    // MARK: - Fetch News
    func fetchNews() {
        Firestore.firestore()
            .collection("news")
            .order(by: "createdAt", descending: true)
            .getDocuments { snap, err in
                isLoadingNews = false
                guard let docs = snap?.documents else { return }

                self.news = docs.map { doc in
                    let d = doc.data()
                    return AdminItem(
                        id: doc.documentID,
                        title: d["title"] as? String ?? "",
                        description: d["description"] as? String ?? "",
                        imageURL: d["imageURL"] as? String ?? "",
                        images: d["images"] as? [String] ?? [] ,
                        createdAt: d["createdAt"] as? Timestamp
                    )
                }
            }
    }

    // MARK: - STANDINGS VIEW
    var standingsSection: some View {
        VStack {
            HStack(spacing: 8) {
                if let logoURL = URL(string: vm.leagueLogo) {
                    AsyncImage(url: logoURL) { img in
                        img.resizable().scaledToFit()
                    } placeholder: {
                        Color.gray.opacity(0.2)
                    }
                    .frame(width: 26, height: 26)
                    .clipShape(Circle())
                }
                
                Text(vm.leagueName).font(.headline).bold()
            }
            .padding(.horizontal)

            HStack(spacing: 6) {
                Text("#").frame(width: 20)
                Text("Team").frame(maxWidth: .infinity, alignment: .leading)
                Text("MP").frame(width: 28)
                Text("Goals").frame(width: 50)
                Text("GD").frame(width: 28)
                Text("Pts").frame(width: 28)
            }
            .font(.caption.bold())
            .foregroundColor(.gray)
            .padding(.horizontal, 8)

            Divider().padding(.horizontal, 8)

            VStack(spacing: 4) {
                ForEach(vm.standings) { team in
                    HStack(spacing: 6) {
                        Text("\(team.rank)").frame(width: 20).foregroundColor(.gray)

                        HStack(spacing: 4) {
                            AsyncImage(url: URL(string: team.team.logo)) { img in
                                img.resizable().scaledToFit()
                            } placeholder: {
                                Color.gray.opacity(0.2)
                            }
                            .frame(width: 16, height: 16)
                            .clipShape(Circle())

                            Text(team.team.name)
                                .font(.system(size: 14))
                                .lineLimit(1)
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)

                        Text("\(team.all.played)").frame(width: 28)
                        Text("\(team.all.goals.forGoals)-\(team.all.goals.against)").frame(width: 50)
                        Text("\(team.goalsDiff)").frame(width: 28)
                        Text("\(team.points)").frame(width: 28)
                    }
                    .padding(.vertical, 2)
                    .padding(.horizontal, 8)
                    .background(team.rank % 2 == 0 ? Color(.systemGray6) : Color.white)
                    .cornerRadius(6)
                }
            }
            .padding(.bottom, 30)
        }
    }
}
