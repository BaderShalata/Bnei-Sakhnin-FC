//
//  AdminSectionDetailView.swift
//  BneiSakhninApp
//
//  Created by Yazan Basher on 27/10/2025.
//
import SwiftUI
import FirebaseFirestore
import FirebaseStorage

struct AdminSectionDetailView: View {
    let section: String
    @State private var title = ""
    @State private var description = ""
    @State private var image: UIImage? = nil
    @State private var isUploading = false
    @State private var showImagePicker = false
    @Environment(\.dismiss) var dismiss

    var body: some View {
        ScrollView {
            VStack(spacing: 20) {
                Text("Add New \(section.capitalized) Item")
                    .font(.title)
                    .bold()

                TextField("Title", text: $title)
                    .textFieldStyle(RoundedBorderTextFieldStyle())

                TextField("Description", text: $description, axis: .vertical)
                    .textFieldStyle(RoundedBorderTextFieldStyle())
                    .lineLimit(3...6)

                if let image = image {
                    Image(uiImage: image)
                        .resizable()
                        .scaledToFit()
                        .frame(height: 200)
                        .cornerRadius(12)
                        .padding(.horizontal)
                }

                Button("Select Image") {
                    showImagePicker.toggle()
                }
                .buttonStyle(.borderedProminent)

                if isUploading {
                    ProgressView("Uploading...")
                } else {
                    Button("Save") {
                        saveItem()
                    }
                    .buttonStyle(.borderedProminent)
                    .disabled(title.isEmpty || description.isEmpty)
                }
            }
            .padding()
        }
        .sheet(isPresented: $showImagePicker) {
            ImagePicker(selectedImage: $image)
        }
    }

    // MARK: - Save to Firestore
    func saveItem() {
        isUploading = true
        let db = Firestore.firestore()
        let docRef = db.collection(section.lowercased()).document()

        if let image = image {
            uploadImage(image) { url in
                saveData(url: url)
            }
        } else {
            saveData(url: nil)
        }
    }

    func saveData(url: String?) {
        let db = Firestore.firestore()
        db.collection(section.lowercased()).addDocument(data: [
            "title": title,
            "description": description,
            "imageURL": url ?? "",
            "createdAt": Timestamp(date: Date())
        ]) { err in
            isUploading = false
            if err == nil {
                dismiss()
            }
        }
    }

    func uploadImage(_ image: UIImage, completion: @escaping (String?) -> Void) {
        let storageRef = Storage.storage().reference()
        let imageRef = storageRef.child("\(section)/\(UUID().uuidString).jpg")
        if let data = image.jpegData(compressionQuality: 0.8) {
            imageRef.putData(data) { _, error in
                guard error == nil else {
                    completion(nil)
                    return
                }
                imageRef.downloadURL { url, _ in
                    completion(url?.absoluteString)
                }
            }
        }
    }
}

