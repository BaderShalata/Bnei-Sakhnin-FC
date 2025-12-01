//
//  Videos.swift
//  BneiSakhninApp
//
//  Created by Yazan Basher on 03/11/2025.
//

import SwiftUI
import FirebaseFirestore
import AVKit

struct Videos: View {
    @State private var videos: [AdminItem] = []
    @State private var isLoading = true

    let columns = [
        GridItem(.flexible(), spacing: 16),
        GridItem(.flexible(), spacing: 16)
    ]

    var body: some View {
        NavigationView {
            ScrollView {
                if isLoading {
                    ProgressView("Loading videos...")
                        .padding()
                } else if videos.isEmpty {
                    Text("No videos available at the moment.")
                        .padding()
                } else {
                    LazyVGrid(columns: columns, spacing: 16) {
                        ForEach(videos) { video in
                            NavigationLink(destination: VideoPlayerView(videoItem: video)) {
                                VideoCardView(item: video)
                            }
                        }
                    }
                    .padding(.horizontal)
                    .padding(.top, 12)
                }
            }
            .refreshable {
                            fetchVideos()
                        }
            .navigationTitle("Videos")
        }
        .onAppear {
            fetchVideos()
        }
    }

    func fetchVideos() {
        isLoading = true
        let db = Firestore.firestore()
        db.collection("videos")
            .order(by: "createdAt", descending: true)
            .getDocuments { snapshot, error in
                isLoading = false
                if let error = error {
                    print("Error fetching videos: \(error.localizedDescription)")
                    return
                }

                self.videos = snapshot?.documents.compactMap { doc in
                    let data = doc.data()
                    let title = data["title"] as? String ?? "(no title)"
                    let description = data["description"] as? String ?? ""
                    let imageURL = data["imageURL"] as? String ?? ""
                    let videoURL = data["videoURL"] as? String ?? ""

                    return AdminItem(
                        id: doc.documentID,
                        title: title,
                        description: description,
                        imageURL: imageURL,
                        videoURL: videoURL
                    )
                } ?? []
            }
    }
}
