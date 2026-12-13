import SwiftUI
import FirebaseFirestore

struct Home: View {
    @StateObject private var fixturesVM = FixturesViewModel() // For next match
    @State private var showMoreMenu = false
    @State private var news: [AdminItem] = []
    @State private var isLoadingNews = true

    var body: some View {
//        NavigationView {
            ScrollView {
                VStack(spacing: 5) {

                    // ---------------------------------------------------------
                    // MARK: - NEXT FIXTURE COUNTDOWN CARD
                    // ---------------------------------------------------------

                    if let nextMatch = fixturesVM.nextFixture,
                       let matchDate = ISO8601DateFormatter().date(from: nextMatch.fixture.date) {

                        VStack(spacing: 12) {
                            Text("Next Match Countdown")
                                .font(.headline)
                                .foregroundColor(.white)
                            
                            CountdownView(targetDate: matchDate)
                                .font(.system(size: 32, weight: .bold, design: .rounded))
                                .foregroundColor(.white)
                            
                            FixtureCardView(match: nextMatch)
                        }
                        .padding()
                        .background(
                            RoundedRectangle(cornerRadius: 20)
                                .fill(
                                    LinearGradient(
                                        colors: [Color.red, Color.black],
                                        startPoint: .topLeading,
                                        endPoint: .bottomTrailing
                                    )
                                )
                        )
                        .padding(.horizontal)
                        .shadow(radius: 5)

                    } else {
                        ProgressView("Loading next match...")
                            .padding(.top, 10)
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

                            // 🔥 Featured BIG top card
                            NavigationLink(destination: ItemDetailView(item: news.first!)) {
                                FeaturedNewsCardView(item: news.first!)
                            }
                            .buttonStyle(.plain)

                            // 🔥 Remaining news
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

                }
            }
            .padding(.top, 16)

            // ---------------------------------------------------------
            // MARK: - PULL-TO-REFRESH
            // ---------------------------------------------------------
            .refreshable {
                fetchNews()
                await fixturesVM.fetchFixtures()
            }

            .navigationTitle("Home")
            .toolbar {
                ToolbarItem(placement: .navigationBarTrailing) {
                    Button(action: { showMoreMenu = true }) {
                        Image(systemName: "ellipsis.circle")
                    }
                }
            }

            // Initial load
            .task {
                await fixturesVM.fetchFixtures()
                fetchNews()
            }
//        }
    }

    // ---------------------------------------------------------
    // MARK: - FETCH NEWS
    // ---------------------------------------------------------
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
                        images: d["images"] as? [String] ?? [],
                        createdAt: d["createdAt"] as? Timestamp
                    )
                }
            }
    }
}

// ---------------------------------------------------------
// MARK: - FIXTURE CARD VIEW
// ---------------------------------------------------------
struct FixtureCardView: View {
    let match: Fixture

    var body: some View {
        HStack(spacing: 16) {
            TeamView(team: match.teams.home)
            Text("VS")
                .font(.headline)
                .foregroundColor(.white)
            TeamView(team: match.teams.away)
        }
        .padding()
        .background(Color.white.opacity(0.2))
        .cornerRadius(15)
    }
}

struct TeamView: View {
    let team: Team

    var body: some View {
        VStack(spacing: 8) {
                if let logoString = team.logo, let url = URL(string: logoString) {
                    AsyncImage(url: url) { image in
                        image
                            .resizable()
                            .scaledToFit()
                            .frame(width: 60, height: 60)
                    } placeholder: {
                        ProgressView()
                    }
                } else {
                    Circle()
                        .fill(Color.gray)
                        .frame(width: 60, height: 60)
                }


            Text(team.name)
                .font(.subheadline)
                .foregroundColor(.white)
        }
    }
}
