import SwiftUI

struct VideoCardView: View {
    let item: AdminItem

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            if let imageURL = item.imageURL,
               let url = URL(string: imageURL), !imageURL.isEmpty {
                AsyncImage(url: url) { img in
                    img.resizable()
                        .scaledToFill()
                        .frame(height: 140)
                        .clipped()
                        .cornerRadius(12)
                } placeholder: {
                    RoundedRectangle(cornerRadius: 12)
                        .fill(Color.gray.opacity(0.3))
                        .frame(height: 140)
                        .overlay(ProgressView())
                }
            } else {
                RoundedRectangle(cornerRadius: 12)
                    .fill(Color(.systemGray4))
                    .frame(height: 140)
                    .overlay(
                        Image(systemName: "video.fill")
                            .resizable()
                            .scaledToFit()
                            .frame(width: 40, height: 40)
                            .foregroundColor(.white)
                    )
            }

            Text(item.title)
                .font(.headline)
                .foregroundColor(.primary)
                .lineLimit(1)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}
