//
//  VideoPlayerView.swift
//  BneiSakhninApp
//
//  Created by Yazan Basher on 04/11/2025.
//
import SwiftUI
import AVKit

struct VideoPlayerView: View {
    let videoItem: AdminItem

    var body: some View {
        if let videoURL = videoItem.videoURL,
           let url = URL(string: videoURL) {
            VideoPlayer(player: AVPlayer(url: url))
                .navigationTitle(videoItem.title)
                .navigationBarTitleDisplayMode(.inline)
                .onDisappear {
                    AVPlayer(url: url).pause()
                }
        } else {
            Text("This video is unavailable.")
                .foregroundColor(.secondary)
                .navigationTitle("Unavailable")
        }
    }
}

