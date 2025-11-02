//
//  NewsCardView.swift
//  BneiSakhninApp
//
//  Created by Yazan Basher on 02/11/2025.
//
import SwiftUI

struct NewsCardView: View {
    let item: AdminItem

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            if let imageURL = item.imageURL, let url = URL(string: imageURL) {
                AsyncImage(url: url) { img in
                    img.resizable()
                        .scaledToFill()
                        .frame(maxWidth: .infinity)
                        .frame(height: 180)
                        .clipped()
                        .cornerRadius(12)
                } placeholder: {
                    RoundedRectangle(cornerRadius: 12)
                        .fill(Color.gray.opacity(0.3))
                        .frame(height: 180)
                        .overlay(ProgressView())
                }
            } else {
                RoundedRectangle(cornerRadius: 12)
                    .fill(Color.gray.opacity(0.3))
                    .frame(height: 180)
                    .overlay(
                        Text("No image")
                            .foregroundColor(.secondary)
                    )
                    .cornerRadius(12)
            }


            Text(item.title)
                .font(.headline)
                .foregroundColor(.primary)

            Text(item.description)
                .font(.subheadline)
                .foregroundColor(.secondary)
                .lineLimit(2)
        }
        .padding()
        .background(Color(.systemBackground))
        .cornerRadius(16)
        .shadow(radius: 2)
    }
}

