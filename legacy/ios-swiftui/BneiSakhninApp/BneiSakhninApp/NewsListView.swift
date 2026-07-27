//
//  NewsListView.swift
//  BneiSakhninApp
//
//  Created by Yazan Basher on 02/11/2025.
//
import SwiftUI
import FirebaseFirestore

struct NewsListView: View {
    @State private var items: [AdminItem] = []

    var body: some View {
        NavigationView {
            ScrollView {
                LazyVStack(spacing: 16) {
                    ForEach(items) { item in
                        NavigationLink(destination: ItemDetailView(item: item)) {
                            NewsCardView(item: item)
                        }
                    }
                }
                .padding()
            }
            .navigationTitle("Latest News")
            .onAppear(perform: fetchItems)
        }
    }

    func fetchItems() {
        Firestore.firestore().collection("news") // 👈 make sure this matches your Firestore collection name
            .order(by: "createdAt", descending: true)
            .getDocuments { snapshot, error in
                if let error = error {
                    print("❌ Error fetching news: \(error.localizedDescription)")
                    return
                }
                guard let docs = snapshot?.documents else { return }

                self.items = docs.compactMap { doc in
                    let data = doc.data()
                    return AdminItem(
                        id: doc.documentID,
                        title: data["title"] as? String ?? "",
                        description: data["description"] as? String ?? "",
                        imageURL: data["imageURL"] as? String
                    )
                }
            }
    }
}

