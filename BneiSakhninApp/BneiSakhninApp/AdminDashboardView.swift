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
import PhotosUI

// MARK: - Admin Dashboard
struct AdminDashboardView: View {
    @State private var newAdminEmail = ""
    @State private var showSuccess = false
    @State private var errorMessage: String?
    @State private var isAdding = false

    var body: some View {
        NavigationView {
            ScrollView {
                VStack(spacing: 20) {
                    Text("Admin Dashboard")
                        .font(.largeTitle)
                        .bold()
                        .padding(.top, 20)

                    Text("Manage content and admin access")
                        .foregroundColor(.gray)

                    Divider().padding(.vertical, 10)

                    // --- Existing sections ---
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

                    Divider().padding(.vertical, 16)

                    // --- Add new admin section ---
                    VStack(spacing: 12) {
                        Text("Add New Admin")
                            .font(.headline)
                            .frame(maxWidth: .infinity, alignment: .leading)

                        TextField("Enter Gmail address", text: $newAdminEmail)
                            .keyboardType(.emailAddress)
                            .autocapitalization(.none)
                            .padding()
                            .background(Color(.secondarySystemBackground))
                            .cornerRadius(8)

                        Button(action: addAdminEmail) {
                            if isAdding {
                                ProgressView()
                                    .progressViewStyle(.circular)
                                    .frame(maxWidth: .infinity)
                            } else {
                                Text("Add Admin")
                                    .fontWeight(.semibold)
                                    .frame(maxWidth: .infinity)
                                    .padding()
                                    .background(Color("RedSakh"))
                                    .foregroundColor(.white)
                                    .cornerRadius(8)
                            }
                        }
                        .disabled(newAdminEmail.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                    }
                    .padding()
                    .background(Color(.systemBackground))
                    .cornerRadius(12)
                    .shadow(color: .black.opacity(0.05), radius: 6, y: 3)

                    Spacer(minLength: 40)
                }
                .padding()
            }
            .navigationTitle("Admin Panel")
            .alert(isPresented: $showSuccess) {
                Alert(title: Text("✅ Success"),
                      message: Text("New admin added successfully."),
                      dismissButton: .default(Text("OK")))
            }
            .alert("❌ Error", isPresented: .constant(errorMessage != nil), actions: {
                Button("OK") { errorMessage = nil }
            }, message: {
                Text(errorMessage ?? "Unknown error")
            })

        }
    }

    // MARK: - Add new admin to Firestore
    private func addAdminEmail() {
        let email = newAdminEmail.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        guard !email.isEmpty, email.contains("@") else {
            errorMessage = "Please enter a valid email."
            return
        }

        isAdding = true
        let db = Firestore.firestore()
        let ref = db.collection("adminEmails").document(email)

        ref.setData(["createdAt": Timestamp(date: Date())], merge: true) { error in
            isAdding = false
            if let error = error {
                errorMessage = "Failed to add admin: \(error.localizedDescription)"
            } else {
                showSuccess = true
                newAdminEmail = ""
            }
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
                            Text(item.description)
                                .font(.subheadline)
                                .foregroundColor(.gray)
                                .lineLimit(2)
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
                    let videoURL = data["videoURL"] as? String ?? ""
                    let price = data["price"] as? Double
                    
                    return AdminItem(
                        id: doc.documentID,
                        title: title,
                        description: description,
                        imageURL: imageURL,
                        videoURL: videoURL,
                        price: price
                    )
                }
            }
    }
    
    
    // MARK: - Delete (Firestore + Storage files)
    func deleteItems(at offsets: IndexSet) {
        let db = Firestore.firestore()
        let storage = Storage.storage()  // Uses default bucket: firebasestorage.app
        
        offsets.forEach { index in
            let item = items[index]
            let docRef = db.collection(section.collectionName).document(item.id)
            
            // 1️⃣ Delete image from Storage if valid and matches current bucket
            if let imageURL = item.imageURL, !imageURL.isEmpty {
                if imageURL.contains("firebasestorage.app") {
                    let imageRef = storage.reference(forURL: imageURL)
                    imageRef.delete { error in
                        if let error = error {
                            print("⚠️ Image delete failed:", error.localizedDescription)
                        }
                    }
                } else {
                    print("⚠️ Skipped deleting image from old bucket:", imageURL)
                }
            }
            
            // 2️⃣ Delete video from Storage if valid and matches current bucket
            if let videoURL = item.videoURL, !videoURL.isEmpty {
                if videoURL.contains("firebasestorage.app") {
                    let videoRef = storage.reference(forURL: videoURL)
                    videoRef.delete { error in
                        if let error = error {
                            print("⚠️ Video delete failed:", error.localizedDescription)
                        }
                    }
                } else {
                    print("⚠️ Skipped deleting video from old bucket:", videoURL)
                }
            }
            
            // 3️⃣ Delete Firestore document
            docRef.delete { error in
                if let error = error {
                    print("❌ Firestore delete failed:", error.localizedDescription)
                } else {
                    items.remove(at: index)
                    print("✅ Firestore doc deleted:", item.id)
                }
            }
        }
    }
}

// MARK: - Simple model for items
struct AdminItem: Identifiable {
    var id: String
    var title: String
    var description: String
    var imageURL: String?
    var videoURL: String?      // NEW: video support 🎥
    var price: Double?
}

// MARK: - Add Item View (title, description, optional image + video)
// MARK: - Add Item View (title, description, optional image + video)
struct AddItemView: View {
    let section: AdminSection
    @Binding var items: [AdminItem]
    @Environment(\.dismiss) var dismiss

    @State private var title = ""
    @State private var description = ""
    @State private var image: UIImage? = nil
    @State private var video: URL? = nil

    @State private var showImagePicker = false
    @State private var showVideoPicker = false
    @State private var price: String = ""   // as text field

    @State private var isUploading = false

    var body: some View {
        NavigationView {
            Form {
                Section(header: Text("Details")) {
                    TextField("Title", text: $title)
                    TextEditor(text: $description)
                        .frame(height: 120)
                }

                Section(header: Text("Image")) {
                    if let image = image {
                        Image(uiImage: image)
                            .resizable()
                            .scaledToFit()
                            .frame(height: 150)
                    }
                    Button("Select Image") { showImagePicker = true }
                }

                if section == .videos {
                    Section(header: Text("Video File")) {
                        if let video = video {
                            Text("Selected: \(video.lastPathComponent)")
                                .foregroundColor(.gray)
                                .font(.footnote)
                        }
                        Button("Select Video") { showVideoPicker = true }
                    }
                }
                if section == .shop {
                    Section(header: Text("Price")) {
                        TextField("Price (e.g. 150)", text: $price)
                            .keyboardType(.decimalPad)
                    }
                }

            }
            .navigationTitle("Add \(section.title.replacingOccurrences(of: "Manage ", with: ""))")
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    if isUploading {
                        ProgressView()
                    } else {
                        Button("Save") { saveItem() }
                            .disabled(title.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                    }
                }
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") { dismiss() }
                }
            }
            .sheet(isPresented: $showImagePicker) {
                ImagePicker(selectedImage: $image)
            }
            .sheet(isPresented: $showVideoPicker) {
                VideoPicker(selectedVideoURL: $video)
            }
        }
    }

    // MARK: - Save item to Firestore
    func saveItem() {
        isUploading = true
        let db = Firestore.firestore()

        func uploadImageIfNeeded(completion: @escaping (String?) -> Void) {
            if let img = image {
                uploadImage(img, completion: completion)
            } else {
                completion(nil)
            }
        }

        func uploadVideoIfNeeded(completion: @escaping (String?) -> Void) {
            if let file = video {
                uploadVideo(file, completion: completion)
            } else {
                completion(nil)
            }
        }

        uploadImageIfNeeded { uploadedImageURL in
            uploadVideoIfNeeded { uploadedVideoURL in

                // Basic Firestore data
                var data: [String: Any] = [
                    "title": title,
                    "description": description,
                    "imageURL": uploadedImageURL ?? "",
                    "videoURL": uploadedVideoURL ?? "",
                    "createdAt": Timestamp(date: Date())
                ]

                // ✅ Add price ONLY for shop items
                if section == .shop, let priceValue = Double(price) {
                    data["price"] = priceValue
                }

                var ref: DocumentReference? = nil
                ref = db.collection(section.collectionName).addDocument(data: data) { error in
                    isUploading = false
                    if let error = error {
                        print("Error saving Firestore doc:", error.localizedDescription)
                        return
                    }

                    if let id = ref?.documentID {
                        let newItem = AdminItem(
                            id: id,
                            title: title,
                            description: description,
                            imageURL: uploadedImageURL,
                            videoURL: uploadedVideoURL,
                            price: section == .shop ? Double(price) : nil // ✅ assign price locally
                        )
                        items.insert(newItem, at: 0)
                    }

                    dismiss()
                }
            }
        }
    }


    // MARK: - Upload image
    func uploadImage(_ image: UIImage, completion: @escaping (String?) -> Void) {
        let ref = Storage.storage().reference()
            .child("\(section.collectionName)/images/\(UUID().uuidString).jpg")

        guard let data = image.jpegData(compressionQuality: 0.8) else {
            completion(nil)
            return
        }

        ref.putData(data, metadata: nil) { _, error in
            if let error = error {
                completion(nil)
                return
            }

            ref.downloadURL { url, _ in
                completion(url?.absoluteString)
            }
        }
    }



    // MARK: - Upload video
    func uploadVideo(_ videoURL: URL, completion: @escaping (String?) -> Void) {
        let ref = Storage.storage().reference()
            .child("\(section.collectionName)/videos/\(UUID().uuidString).mp4")

        ref.putFile(from: videoURL, metadata: nil) { _, error in
            if let error = error {
                print("Video upload failed:", error.localizedDescription)
                completion(nil)
                return
            }
            ref.downloadURL { url, _ in
                completion(url?.absoluteString)
            }
        }
    }
}

// MARK: - ImagePicker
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

// MARK: - VideoPicker (NEW 🎥)
struct VideoPicker: UIViewControllerRepresentable {
    @Binding var selectedVideoURL: URL?
    @Environment(\.dismiss) var dismiss

    func makeUIViewController(context: Context) -> PHPickerViewController {
        var config = PHPickerConfiguration()
        config.filter = .videos
        config.selectionLimit = 1

        let picker = PHPickerViewController(configuration: config)
        picker.delegate = context.coordinator
        return picker
    }

    func updateUIViewController(_ uiViewController: PHPickerViewController, context: Context) {}
    func makeCoordinator() -> Coordinator { Coordinator(self) }

    class Coordinator: NSObject, PHPickerViewControllerDelegate {
        let parent: VideoPicker
        init(_ parent: VideoPicker) { self.parent = parent }

        func picker(_ picker: PHPickerViewController, didFinishPicking results: [PHPickerResult]) {
            guard let provider = results.first?.itemProvider else {
                picker.dismiss(animated: true)
                return
            }

            if provider.hasItemConformingToTypeIdentifier("public.movie") {
                provider.loadFileRepresentation(forTypeIdentifier: "public.movie") { url, error in
                    if let url {
                        // Copy video to a temp URL (required)
                        let tempURL = URL(fileURLWithPath: NSTemporaryDirectory())
                            .appendingPathComponent(UUID().uuidString + ".mp4")
                        try? FileManager.default.copyItem(at: url, to: tempURL)
                        DispatchQueue.main.async {
                            self.parent.selectedVideoURL = tempURL
                        }
                    }
                    picker.dismiss(animated: true)
                }
            } else {
                picker.dismiss(animated: true)
            }
        }
    }
}
