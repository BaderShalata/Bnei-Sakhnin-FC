import SwiftUI
import FirebaseFirestore

struct Home: View {
    @State private var showMoreMenu = false
    @State private var news: [AdminItem] = []
    @State private var isLoading = true

    var body: some View {
        NavigationView {
            ZStack {
                if isLoading {
                    ProgressView("Loading news...")
                } else if news.isEmpty {
                    Text("No news yet.")
                        .foregroundColor(.gray)
                        .padding()
                } else {
                    ScrollView {
                        LazyVStack(spacing: 16) {
                            ForEach(news) { item in
                                NavigationLink(destination: ItemDetailView(item: item)) {
                                    NewsCardView(item: item)
                                }
                            }
                        }
                        .padding()
                    }
                }

                // Overlay menu
                if showMoreMenu {
                    MoreMenuView(showMenu: $showMoreMenu)
                }
            }
            .navigationTitle("News")
            .toolbar {
                ToolbarItem(placement: .navigationBarTrailing) {
                    Button(action: {
                        showMoreMenu = true
                    }) {
                        Image(systemName: "ellipsis.circle")
                    }
                }
            }
            .onAppear {
                fetchNews()
            }
        }
    }

    func fetchNews() {
        let db = Firestore.firestore()
        db.collection("news")
            .order(by: "createdAt", descending: true)
            .getDocuments { snapshot, error in
                isLoading = false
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
