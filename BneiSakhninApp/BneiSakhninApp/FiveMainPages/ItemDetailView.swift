import SwiftUI
import FirebaseFirestore
import Foundation

struct ItemDetailView: View {
    let item: AdminItem

    // Combine main + extra images
    var allImages: [String] {
        var arr: [String] = []
        if let main = item.imageURL, !main.isEmpty { arr.append(main) }
        arr.append(contentsOf: item.images)
        return arr
    }

    // Pretty formatted date
    var formattedDate: String {
        guard let ts = item.createdAt else { return "" }
        let date = ts.dateValue()
        let f = DateFormatter()
        f.dateFormat = "dd MMM yyyy · HH:mm"
        return f.string(from: date)
    }

    // Data for sharing
    var shareContent: [Any] {
        var itemsToShare: [Any] = []

        itemsToShare.append(item.title)
        itemsToShare.append(item.description)

        if let firstImage = allImages.first,
           let url = URL(string: firstImage) {
            itemsToShare.append(url)
        }

        // Optional: app link
        if let deepLink = URL(string: "https://yourapp.com/news/\(item.id)") {
            itemsToShare.append(deepLink)
        }

        return itemsToShare
    }

    @State private var showShareSheet = false

    var body: some View {

        ZStack {
            // 🔥 FULL PAGE RED–WHITE MERGED BACKGROUND
            LinearGradient(
                gradient: Gradient(colors: [
                    Color("RedSakh").opacity(0.85),
                    Color.white
                ]),
                startPoint: .topLeading,
                endPoint: .bottomTrailing
            )
            .ignoresSafeArea()

            ScrollView(showsIndicators: false) {
                VStack(alignment: .leading, spacing: 16) {

                    // MARK: - TITLE
                    Text(item.title)
                        .font(.largeTitle)
                        .bold()
                        .foregroundColor(.white)
                        .padding(.horizontal)

                    // MARK: - DATE
                    HStack(spacing: 6) {
                        Image(systemName: "clock")
                            .foregroundColor(.white.opacity(0.8))
                        Text(formattedDate)
                            .foregroundColor(.white.opacity(0.8))
                            .font(.subheadline)
                    }
                    .padding(.horizontal)

                    // MARK: - IMAGE SWIPER
                    TabView {
                        ForEach(allImages, id: \.self) { imgURL in
                            AsyncImage(url: URL(string: imgURL)) { img in
                                img.resizable()
                                    .scaledToFill()
                            } placeholder: {
                                Color.gray.opacity(0.3)
                            }
                            .frame(height: 280)
                            .clipped()
                            .cornerRadius(15)
                            .shadow(radius: 6)
                            .padding(.horizontal)
                        }
                    }
                    .frame(height: 280)
                    .tabViewStyle(PageTabViewStyle())
                    .indexViewStyle(PageIndexViewStyle(backgroundDisplayMode: .always))

                    // MARK: - DESCRIPTION
                    Text(item.description)
                        .font(.body)
                        .foregroundColor(.white.opacity(0.95))
                        .padding(.horizontal)
                        .padding(.vertical, 10)
                        .background(
                            RoundedRectangle(cornerRadius: 12)
                                .fill(Color.white.opacity(0.15))
                        )
                        .padding(.horizontal)

                    Spacer()
                }
                .padding(.top, 20)
            }
        }
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .navigationBarTrailing) {
                Button(action: {
                    showShareSheet = true
                }) {
                    Image(systemName: "square.and.arrow.up")
                        .foregroundColor(.white)
                }
            }
        }
        .sheet(isPresented: $showShareSheet) {
            ActivityView(activityItems: shareContent)
        }
    }
}

// MARK: - UIKit Share Sheet Bridge
struct ActivityView: UIViewControllerRepresentable {
    let activityItems: [Any]

    func makeUIViewController(context: Context) -> UIActivityViewController {
        UIActivityViewController(activityItems: activityItems, applicationActivities: nil)
    }

    func updateUIViewController(_ uiViewController: UIActivityViewController,
                                context: Context) {}
}
