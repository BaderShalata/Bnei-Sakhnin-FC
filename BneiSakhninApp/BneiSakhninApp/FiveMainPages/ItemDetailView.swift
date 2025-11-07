//
//  ItemDetailView.swift
//  BneiSakhninApp
//
//  Created by Yazan Basher on 02/11/2025.
//
import SwiftUI

struct ItemDetailView: View {
    let item: AdminItem

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                if let imageURL = item.imageURL, let url = URL(string: imageURL) {
                    AsyncImage(url: url) { image in
                        image.resizable()
                            .scaledToFit()
                            .cornerRadius(12)
                    } placeholder: {
                        RoundedRectangle(cornerRadius: 12)
                            .fill(Color.gray.opacity(0.3))
                            .overlay(ProgressView())
                    }
                    .frame(maxWidth: .infinity)
                    .frame(height: 250)
                } else {
                    RoundedRectangle(cornerRadius: 12)
                        .fill(Color.gray.opacity(0.3))
                        .overlay(
                            Text("No image available")
                                .foregroundColor(.secondary)
                        )
                        .frame(maxWidth: .infinity)
                        .frame(height: 250)
                }


                Text(item.title)
                    .font(.title)
                    .fontWeight(.bold)

                Text(item.description)
                    .font(.body)
                    .foregroundColor(.secondary)

                Spacer()
            }
            .padding()
        }
        .navigationTitle("Details")
        .navigationBarTitleDisplayMode(.inline)
    }
}

