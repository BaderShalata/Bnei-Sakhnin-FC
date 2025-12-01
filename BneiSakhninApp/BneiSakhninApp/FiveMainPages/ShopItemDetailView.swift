//
//  ShopItemDetailView.swift
//  BneiSakhninApp
//

import SwiftUI
import FirebaseAuth
import FirebaseFirestore

struct ShopItemDetailView: View {
    let item: AdminItem
    
    @State private var selectedSize = ""
    @State private var redirectToLogin = false
    @State private var addedToBag = false
    
    var body: some View {
        ScrollView {
            
            // MARK: - Product Images Carousel
            TabView {
                if let url = item.imageURL {
                    AsyncImage(url: URL(string: url)) { img in
                        img.resizable().scaledToFit()
                    } placeholder: {
                        ProgressView()
                    }
                }
                // Extra images
                ForEach(item.images, id: \.self) { imgURL in
                    AsyncImage(url: URL(string: imgURL)) { img in
                        img.resizable().scaledToFit()
                    } placeholder: { ProgressView() }
                }
            }.frame(height: 320)
                .tabViewStyle(PageTabViewStyle())
            
            VStack(alignment: .leading, spacing: 16) {
                
                Text(item.title)
                    .font(.title)
                    .bold()
                
                Text(item.description)
                    .foregroundColor(.gray)
                    .font(.body)
                
                Text("₪\(item.price ?? 0, specifier: "%.2f")")
                    .font(.title2)
                    .foregroundColor(.red)
                    .bold()
                
                Divider()
                
                // MARK: - Sizes
                Text("Select Size")
                    .font(.headline)
                
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack {
                        ForEach(item.sizes, id: \.self) { size in
                            Text(size)
                                .padding()
                                .background(selectedSize == size ? Color("RedSakh") : Color.gray.opacity(0.2))
                                .foregroundColor(selectedSize == size ? .white : .black)
                                .cornerRadius(10)
                                .onTapGesture { selectedSize = size }
                        }
                    }
                }
                
                // MARK: - Add to Bag button
                Button(action: { addToBag() }) {
                    Text("Add to Bag")
                        .font(.headline)
                        .frame(maxWidth: .infinity)
                        .padding()
                        .background(selectedSize.isEmpty ? Color.gray : Color("RedSakh"))
                        .foregroundColor(.white)
                        .cornerRadius(12)
                }
                .disabled(selectedSize.isEmpty)
            }
            .padding()
        }
        .navigationTitle("Item Details")
        
        // MARK: - Redirect to login page
        NavigationLink("", destination: SignInView(), isActive: $redirectToLogin)
            .hidden()
        
        // MARK: - Success alert
            .alert("Added to Bag!", isPresented: $addedToBag) {
                Button("OK", role: .cancel) {}
            }
    }
    
    
    // MARK: - Add item to bag in Firestore
    func addToBag() {
        
        guard let user = Auth.auth().currentUser else {
            redirectToLogin = true
            return
        }
        
        let db = Firestore.firestore()
        
        // CREATE DOC FIRST
        let docRef = db.collection("users")
            .document(user.uid)
            .collection("bag")
            .document()   // auto ID created HERE
        
        let data: [String: Any] = [
            "docId": docRef.documentID,   // 🔥 STORE FIRSTRTORE DOC ID
            "itemId": item.id,
            "title": item.title,
            "price": item.price ?? 0,
            "size": selectedSize,
            "imageURL": item.imageURL ?? "",
            "quantity": 1,                // 🔥 STORE QUANTITY (default)
            "timestamp": Timestamp(date: Date())
        ]
        
        // SAVE DATA WITH docId INCLUDED
        docRef.setData(data) { error in
            if let error = error {
                print("❌ Failed to add:", error.localizedDescription)
            } else {
                addedToBag = true
            }
        }
    }
}
