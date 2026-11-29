import Foundation

struct BagItem: Identifiable {
    var id: String
    var itemId: String
    var title: String
    var size: String
    var price: Double
    var imageURL: String
    var quantity: Int

    init(id: String, data: [String: Any]) {
        self.id = id
        self.itemId = data["itemId"] as? String ?? ""
        self.title = data["title"] as? String ?? ""
        self.size = data["size"] as? String ?? ""
        self.price = data["price"] as? Double ?? 0
        self.imageURL = data["imageURL"] as? String ?? ""
        self.quantity = data["quantity"] as? Int ?? 1
    }
}
