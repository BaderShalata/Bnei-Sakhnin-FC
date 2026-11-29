import SwiftUI
import FirebaseAuth
import FirebaseFirestore

struct BagView: View {

    @State private var items: [BagItem] = []
    @State private var isLoggedIn = Auth.auth().currentUser != nil

    var totalPrice: Double {
        items.reduce(0) { $0 + ($1.price * Double($1.quantity)) }
    }

    var body: some View {
        VStack {
            if !isLoggedIn {
                Text("Please sign in to view your bag.")
                    .foregroundColor(.gray)
                    .font(.title3)
            } else {
                List {
                    ForEach(items) { item in
                        BagItemRow(
                            item: item,
                            onIncrease: { updateQuantity(item: item, delta: 1) },
                            onDecrease: { updateQuantity(item: item, delta: -1) }
                        )
                    }
                    .onDelete(perform: deleteItem)
                }

                HStack {
                    Text("Total:")
                        .font(.title2).bold()
                    Spacer()
                    Text("₪\(totalPrice, specifier: "%.2f")")
                        .font(.title2)
                        .foregroundColor(.red)
                }
                .padding()
            }
        }
        .navigationTitle("My Bag")
        .onAppear { loadBag() }
    }
}

// MARK: - Load bag items
extension BagView {
    func loadBag() {
        guard let user = Auth.auth().currentUser else {
            isLoggedIn = false
            return
        }

        Firestore.firestore()
            .collection("users")
            .document(user.uid)
            .collection("bag")
            .order(by: "timestamp", descending: true)
            .getDocuments { snapshot, error in

                if let error = error {
                    print("❌ Error loading bag:", error.localizedDescription)
                    return
                }

                self.items = snapshot?.documents.map { doc in
                    BagItem(id: doc.documentID, data: doc.data())
                } ?? []
            }
    }
}


// MARK: - Update quantity
extension BagView {
    func updateQuantity(item: BagItem, delta: Int) {
        guard let user = Auth.auth().currentUser else { return }

        let newQty = max(1, item.quantity + delta)

        // Update Firestore
        Firestore.firestore()
            .collection("users")
            .document(user.uid)
            .collection("bag")
            .document(item.id)
            .updateData(["quantity": newQty])

        // Update local array
        if let index = items.firstIndex(where: { $0.id == item.id }) {
            items[index].quantity = newQty
        }
    }
}


// MARK: - Delete
extension BagView {
    func deleteItem(at offsets: IndexSet) {
        guard let user = Auth.auth().currentUser else { return }

        for index in offsets {
            let item = items[index]

            Firestore.firestore()
                .collection("users")
                .document(user.uid)
                .collection("bag")
                .document(item.id)
                .delete()
        }

        items.remove(atOffsets: offsets)
    }
}
