import SwiftUI
import FirebaseFirestore

struct Shop: View {
    @State private var shopItems: [AdminItem] = []
    @State private var isLoading = true
    
    // Grid config: 2 columns
    let columns = [GridItem(.flexible()), GridItem(.flexible())]

    var body: some View {
        NavigationView {
            ScrollView {
                if isLoading {
                    ProgressView("Loading...")
                        .padding(.top, 60)
                } else if shopItems.isEmpty {
                    Text("No items available in the shop yet.")
                        .foregroundColor(.secondary)
                        .padding(.top, 60)
                } else {
                    LazyVGrid(columns: columns, spacing: 20) {
                        ForEach(shopItems) { item in
                            NavigationLink(destination: ShopItemDetailView(item: item)) {
                                ShopCardView(item: item)
                            }
                            .buttonStyle(.plain)
                        }
                    }
                    .padding()
                }
            }
            .navigationTitle("Shop")
            .onAppear(perform: loadShopItems)
        }
    }
    
    // MARK: - Load Firestore shop items
    func loadShopItems() {
        Firestore.firestore()
            .collection("shopItems")
            .order(by: "createdAt", descending: true)
            .getDocuments { snapshot, error in
                isLoading = false
                guard let docs = snapshot?.documents, error == nil else {
                    print("Error loading shop items:", error?.localizedDescription ?? "Unknown error")
                    return
                }
                
                self.shopItems = docs.compactMap { doc in
                    let data = doc.data()
                    return AdminItem(
                        id: doc.documentID,
                        title: data["title"] as? String ?? "",
                        description: data["description"] as? String ?? "",
                        imageURL: data["imageURL"] as? String ?? "",
                        images: data["images"] as? [String] ?? [],   // 👈 LOAD EXTRA IMAGES
                        videoURL: nil,
                        price: data["price"] as? Double,
                        sizes: data["sizes"] as? [String] ?? []   // <-- IMPORTANT

                    )
                }
            }
    }
}

struct ShopCardView: View {
    let item: AdminItem
    let cardWidth = UIScreen.main.bounds.width / 2 - 32   // adaptive width for 2-column grid
    
    var body: some View {
        VStack(alignment: .leading) {
            if let urlString = item.imageURL, let url = URL(string: urlString) {
                
                AsyncImage(url: url) { phase in
                    switch phase {
                    case .empty:
                        // Placeholder while loading
                        RoundedRectangle(cornerRadius: 12)
                            .fill(Color.gray.opacity(0.2))
                            .frame(width: cardWidth, height: 150)
                            .overlay(ProgressView())
                        
                    case .success(let image):
                        image.resizable()
                            .scaledToFill()
                            .frame(width: cardWidth, height: 150)
                            .clipped()
                            .cornerRadius(12)
                        
                    case .failure(_):
                        // Error state
                        RoundedRectangle(cornerRadius: 12)
                            .fill(Color.red.opacity(0.2))
                            .frame(width: cardWidth, height: 150)
                            .overlay(
                                Image(systemName: "xmark.octagon.fill")
                                    .foregroundColor(.red)
                                    .font(.title2)
                            )
                        
                    @unknown default:
                        EmptyView()
                    }
                }
            }
            
            Text(item.title)
                .font(.headline)
                .foregroundColor(.primary)
                .lineLimit(1)

            if let price = item.price {
                Text("₪\(String(format: "%.2f", price))")
                    .font(.subheadline)
                    .foregroundColor(Color("RedSakh"))
            }
        }
        .frame(width: cardWidth)   // ✅ fix width for grid layout
        .padding()
        .background(Color(.systemBackground))
        .cornerRadius(16)
        .shadow(color: .black.opacity(0.1), radius: 3, y: 2)
    }
}
