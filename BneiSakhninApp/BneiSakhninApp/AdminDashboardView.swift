//
//  AdminDashboardView.swift
//  BneiSakhninApp
//
//  Created by Yazan Basher on 26/10/2025.
//
import SwiftUI
import FirebaseFirestore
import FirebaseStorage
import Firebase

// MARK: - Admin Dashboard (single file, iOS 15+ compatible)
struct AdminDashboardView: View {
    var body: some View {
        NavigationView {
            VStack(spacing: 20) {
                Text("Admin Dashboard")
                    .font(.largeTitle)
                    .bold()
                    .padding(.top, 20)

                Text("Manage content for your app")
                    .foregroundColor(.gray)

                Divider()
                    .padding(.vertical, 10)

                // Sections
                ForEach(AdminSection.allCases, id: \.self) { section in
                    NavigationLink(destination: AdminSectionDetailView(section: section)) {
                        HStack {
                            Image(systemName: section.icon)
                                .font(.title2)
                            Text(section.title)
                                .font(.headline)
                            Spacer()
                            Image(systemName: "chevron.right")
                        }
                        .padding()
                        .background(Color("RedSakh").opacity(0.1))
                        .cornerRadius(12)
                    }
                    .buttonStyle(.plain)
                }

                Spacer()
            }
            .padding()
            .navigationTitle("Admin Panel")
        }
    }
}

// MARK: - Admin section enum
enum AdminSection: String, CaseIterable, Identifiable {
    case news
    case videos
    case shop

    var id: String { rawValue }

    var title: String {
        switch self {
        case .news: return "Manage News"
        case .videos: return "Manage Videos"
        case .shop: return "Manage Shop Items"
        }
    }

    var icon: String {
        switch self {
        case .news: return "newspaper.fill"
        case .videos: return "video.fill"
        case .shop: return "cart.fill"
        }
    }

    /// collection name used in Firestore / Storage
    var collectionName: String {
        switch self {
        case .news: return "news"
        case .videos: return "videos"
        case .shop: return "shopItems"
        }
    }
}

// MARK: - Detail view for a section (expects AdminSection)
struct AdminSectionDetailView: View {
    let section: AdminSection
    @State private var items: [AdminItem] = []
    @State private var showAddSheet = false
    @State private var isLoading = false

    var body: some View {
        VStack {
            if isLoading {
                ProgressView()
                    .padding()
            }

            List {
                ForEach(items) { item in
                    HStack {
                        if let url = item.imageURL, !url.isEmpty {
                            AsyncImage(url: URL(string: url)) { phase in
                                switch phase {
                                case .empty:
                                    Color.gray.frame(width: 64, height: 64).cornerRadius(8)
                                case .success(let img):
                                    img.resizable().scaledToFill()
                                        .frame(width: 64, height: 64).clipped().cornerRadius(8)
                                case .failure:
                                    Color.red.frame(width: 64, height: 64).cornerRadius(8)
                                @unknown default:
                                    EmptyView()
                                }
                            }
                        } else {
                            Color(UIColor.systemGray5)
                                .frame(width: 64, height: 64)
                                .cornerRadius(8)
                        }

                        VStack(alignment: .leading, spacing: 4) {
                            Text(item.title).font(.headline)
                            Text(item.description).font(.subheadline).foregroundColor(.gray).lineLimit(2)
                        }
                    }
                }
                .onDelete(perform: deleteItems)
            }
            .listStyle(.insetGrouped)

            Button(action: { showAddSheet = true }) {
                Label("Add \(section.title.replacingOccurrences(of: "Manage ", with: ""))", systemImage: "plus.circle.fill")
                    .font(.headline)
                    .frame(maxWidth: .infinity)
                    .padding()
                    .background(Color("RedSakh"))
                    .foregroundColor(.white)
                    .cornerRadius(10)
                    .padding(.horizontal)
            }
            .padding(.bottom, 10)
        }
        .navigationTitle(section.title)
        .sheet(isPresented: $showAddSheet) {
            AddItemView(section: section, items: $items)
        }
        .onAppear {
            loadItems()
        }
    }

    // MARK: - Firestore fetch
    func loadItems() {
        isLoading = true
        let db = Firestore.firestore()
        db.collection(section.collectionName)
            .order(by: "createdAt", descending: true)
            .getDocuments { snapshot, error in
                isLoading = false
                guard let snapshot = snapshot, error == nil else {
                    print("Error fetching \(section.collectionName):", error?.localizedDescription ?? "unknown")
                    return
                }
                self.items = snapshot.documents.compactMap { doc -> AdminItem? in
                    let data = doc.data()
                    let title = data["title"] as? String ?? "(no title)"
                    let description = data["description"] as? String ?? ""
                    let imageURL = data["imageURL"] as? String ?? ""
                    return AdminItem(id: doc.documentID, title: title, description: description, imageURL: imageURL)
                }
            }
    }

    // MARK: - Delete
    func deleteItems(at offsets: IndexSet) {
        let db = Firestore.firestore()
        let ids = offsets.map { items[$0].id }
        for id in ids {
            db.collection(section.collectionName).document(id).delete { error in
                if let error = error {
                    print("Delete error:", error.localizedDescription)
                } else {
                    if let idx = items.firstIndex(where: { $0.id == id }) {
                        items.remove(at: idx)
                    }
                }
            }
        }
    }
}

// Simple model for items
struct AdminItem: Identifiable {
    var id: String
    var title: String
    var description: String
    var imageURL: String?
}

// MARK: - Add Item View (title, description, optional image)
struct AddItemView: View {
    let section: AdminSection
    @Binding var items: [AdminItem]
    @Environment(\.dismiss) var dismiss

    @State private var title = ""
    @State private var description = ""
    @State private var image: UIImage? = nil
    @State private var showImagePicker = false
    @State private var isUploading = false

    var body: some View {
        NavigationView {
            Form {
                Section(header: Text("Details")) {
                    TextField("Title", text: $title)
                    TextEditor(text: $description)
                        .frame(height: 120)
                }

                Section {
                    if let image = image {
                        Image(uiImage: image)
                            .resizable()
                            .scaledToFit()
                            .frame(height: 150)
                    }

                    Button("Select Image") {
                        showImagePicker = true
                    }
                }
            }
            .navigationTitle("Add \(section.title.replacingOccurrences(of: "Manage ", with: ""))")
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    if isUploading {
                        ProgressView()
                    } else {
                        Button("Save") {
                            saveItem()
                        }
                        .disabled(title.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                    }
                }
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") { dismiss() }
                }
            }
            .sheet(isPresented: $showImagePicker) {
                // Use the single picker defined below — named ImagePicker
                ImagePicker(selectedImage: $image)
            }
        }
    }

    // MARK: - Save to Firestore + Storage
    func saveItem() {
        isUploading = true
        let db = Firestore.firestore()

        func writeDocument(imageURL: String?) {
            let data: [String: Any] = [
                "title": title,
                "description": description,
                "imageURL": imageURL ?? "",
                "createdAt": Timestamp(date: Date())
            ]
            db.collection(section.collectionName).addDocument(data: data) { error in
                isUploading = false
                if let error = error {
                    print("Error saving doc:", error.localizedDescription)
                } else {
                    // Insert new item locally so list updates immediately
                    let newItem = AdminItem(id: UUID().uuidString, title: title, description: description, imageURL: imageURL)
                    items.insert(newItem, at: 0)
                    dismiss()
                }
            }
        }

        if let img = image {
            uploadImage(img) { url in
                writeDocument(imageURL: url)
            }
        } else {
            writeDocument(imageURL: nil)
        }
    }

    func uploadImage(_ image: UIImage, completion: @escaping (String?) -> Void) {
        let storageRef = Storage.storage().reference().child("\(section.collectionName)/\(UUID().uuidString).jpg")
        guard let data = image.jpegData(compressionQuality: 0.8) else {
            completion(nil); return
        }
        storageRef.putData(data, metadata: nil) { _, error in
            guard error == nil else {
                print("Upload error:", error!.localizedDescription)
                completion(nil); return
            }
            storageRef.downloadURL { url, _ in
                completion(url?.absoluteString)
            }
        }
    }
}

// MARK: - ImagePicker (single definition)
struct ImagePicker: UIViewControllerRepresentable {
    @Binding var selectedImage: UIImage?
    @Environment(\.dismiss) var dismiss

    func makeUIViewController(context: Context) -> UIImagePickerController {
        let picker = UIImagePickerController()
        picker.delegate = context.coordinator
        picker.allowsEditing = true
        picker.sourceType = .photoLibrary
        return picker
    }

    func updateUIViewController(_ uiViewController: UIImagePickerController, context: Context) {}
    func makeCoordinator() -> Coordinator { Coordinator(self) }

    class Coordinator: NSObject, UINavigationControllerDelegate, UIImagePickerControllerDelegate {
        let parent: ImagePicker
        init(_ parent: ImagePicker) { self.parent = parent }

        func imagePickerController(_ picker: UIImagePickerController, didFinishPickingMediaWithInfo info: [UIImagePickerController.InfoKey : Any]) {
            if let edited = info[.editedImage] as? UIImage { parent.selectedImage = edited }
            else if let original = info[.originalImage] as? UIImage { parent.selectedImage = original }
            picker.dismiss(animated: true)
        }

        func imagePickerControllerDidCancel(_ picker: UIImagePickerController) {
            picker.dismiss(animated: true)
        }
    }
}



