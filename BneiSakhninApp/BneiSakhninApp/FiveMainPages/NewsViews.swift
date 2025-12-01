//
//  NewsViews.swift
//  BneiSakhninApp
//
//  Created by Yazan Basher on 20/11/2025.
//

import SwiftUI

struct BigNewsCardView: View {
    let item: AdminItem

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            if let url = URL(string: item.imageURL ?? "") {
                AsyncImage(url: url) { img in
                    img.resizable()
                        .scaledToFill()
                        .frame(maxWidth: .infinity)
                        .frame(height: 260)
                        .clipped()
                        .cornerRadius(16)
                } placeholder: {
                    RoundedRectangle(cornerRadius: 16)
                        .fill(Color.gray.opacity(0.3))
                        .frame(height: 260)
                        .overlay(ProgressView())
                }
            }

            Text(item.title)
                .font(.title2)
                .bold()
                .foregroundColor(.primary)

            Text(item.description)
                .font(.body)
                .foregroundColor(.secondary)
                .lineLimit(3)
        }
        .padding()
        .background(Color(.systemBackground))
        .cornerRadius(18)
        .shadow(radius: 4)
    }
}

struct SmallNewsCardView: View {
    let item: AdminItem

    var body: some View {
        HStack(spacing: 16) {

            // IMAGE LEFT
            AsyncImage(url: URL(string: item.imageURL ?? "")) { img in
                img.resizable()
                    .scaledToFill()
            } placeholder: {
                Color.gray.opacity(0.3)
            }
            .frame(width: 120, height: 90)
            .cornerRadius(12)
            .clipped()
            .shadow(radius: 4, y: 2)

            VStack(alignment: .leading, spacing: 6) {

                // TITLE
                Text(item.title)
                    .font(.headline)
                    .foregroundColor(.primary)
                    .lineLimit(2)

                // DESCRIPTION
                Text(item.description)
                    .font(.subheadline)
                    .foregroundColor(.secondary)
                    .lineLimit(2)

                // DATE (optional / dynamic later)
                Text("Today")
                    .font(.caption2)
                    .foregroundColor(.gray)
            }

            Spacer()
        }
        .padding(10)
        .background(Color(.systemBackground))
        .cornerRadius(16)
        .shadow(color: .black.opacity(0.1), radius: 5, y: 3)
        .scaleEffectOnPress()
    }
}

