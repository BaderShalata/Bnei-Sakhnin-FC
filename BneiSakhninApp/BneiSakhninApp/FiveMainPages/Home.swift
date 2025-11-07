import SwiftUI
import FirebaseFirestore

struct Home: View {
    @StateObject private var vm = StandingsViewModel()
    @State private var showMoreMenu = false
    @State private var news: [AdminItem] = []
    @State private var isLoadingNews = true

    var body: some View {
        NavigationView {
            ScrollView {
                VStack(spacing: 16) {
                    
                    // MARK: - News Section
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

                    Divider().padding(.vertical, 10)

                    // MARK: - Standings Section
                    if vm.standings.isEmpty {
                        ProgressView("Loading Standings...")
                            .task {
                                await vm.fetchStandings()
                            }
                            .padding(.top, 20)
                    } else {
                        // League header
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
                            
                            Text(vm.leagueName)
                                .font(.headline)
                                .bold()
                        }
                        .padding(.horizontal)
                        
                        // Standings Header Row
                        HStack(spacing: 6) {
                            Text("#").frame(width: 20)
                            Text("Team")
                                .frame(maxWidth: .infinity, alignment: .leading)
                            Text("MP").frame(width: 28)
                            Text("Goals").frame(width: 50)
                            Text("GD").frame(width: 28)
                            Text("Pts").frame(width: 28)
                        }
                        .font(.caption.bold())
                        .foregroundColor(.gray)
                        .padding(.horizontal, 8)
                        
                        Divider().padding(.horizontal, 8)
                        
                        // Standings List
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
                                    
                                    Text("\(team.all.played)").font(.system(size: 14)).frame(width: 28)
                                    Text("\(team.all.goals.forGoals)-\(team.all.goals.against)").font(.system(size: 14)).frame(width: 50)
                                    Text("\(team.goalsDiff)").font(.system(size: 14)).frame(width: 28)
                                    Text("\(team.points)").font(.system(size: 14)).frame(width: 28)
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
            .navigationTitle("Home")
            .toolbar {
                ToolbarItem(placement: .navigationBarTrailing) {
                    Button(action: { showMoreMenu = true }) {
                        Image(systemName: "ellipsis.circle")
                    }
                }
            }
            .onAppear {
                fetchNews()
            }
        }
    }

    // MARK: - Fetch News from Firestore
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
