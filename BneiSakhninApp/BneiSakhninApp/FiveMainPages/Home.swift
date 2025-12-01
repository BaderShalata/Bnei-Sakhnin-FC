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
                        LazyVStack(spacing: 16) {
                            ForEach(news) { item in
                                NavigationLink(destination: ItemDetailView(item: item)) {
                                    NewsCardView(item: item)
                                }
                            }
                        }
                        .padding(.horizontal)
                    }
                }
            }
            .navigationTitle("Home")
            .toolbar {
                ToolbarItem(placement: .navigationBarTrailing) {
                    Button(action: { showMoreMenu = true }) {
                        Image(systemName: "ellipsis.circle")
                    }
                }
            }
            .task {
                await fixturesVM.fetchFixtures()   // Fetch for countdown
                fetchNews()
            }
        }
    }

    // MARK: - Fetch News
    func fetchNews() {
        let db = Firestore.firestore()
        db.collection("news")
            .order(by: "createdAt", descending: true)
            .getDocuments { snapshot, error in
                isLoadingNews = false
                guard let docs = snapshot?.documents else {
                    print("Error loading news:", error?.localizedDescription ?? "")
                    return
                }
                self.news = docs.compactMap { doc in
                    let data = doc.data()
                    return AdminItem(
                        id: doc.documentID,
                        title: data["title"] as? String ?? "",
                        description: data["description"] as? String ?? "",
                        imageURL: data["imageURL"] as? String ?? ""
                    )
                }
            }
    }
}
