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
            .alert("❌ Error",
                   isPresented: Binding(
                    get: { errorMessage != nil },
                    set: { newValue in if !newValue { errorMessage = nil } }
                   ),
                   actions: {
                        Button("OK") { errorMessage = nil }
                   },
                   message: {
                        Text(errorMessage ?? "Unknown error")
                   })
        }
    }

    // MARK: - Add new admin to Firestore
    private func addAdminEmail() {
        let email = newAdminEmail
            .trimmingCharacters(in: .whitespacesAndNewlines)
            .lowercased()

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

// MARK: - Simple model for items
struct AdminItem: Identifiable {
    var id: String
    var title: String
    var description: String
    var imageURL: String?            // main image
    var images: [String]             // extra gallery images
    var videoURL: String?
    var price: Double?
    var sizes: [String]
    var createdAt: Timestamp?

    // Custom init with defaults so older calls still compile
    init(
        id: String,
        title: String,
        description: String,
        imageURL: String? = nil,
        images: [String] = [],
        videoURL: String? = nil,
        price: Double? = nil,
        sizes: [String] = [],
        createdAt: Timestamp? = nil
        
    ) {
        self.id = id
        self.title = title
        self.description = description
        self.imageURL = imageURL
        self.images = images
        self.videoURL = videoURL
        self.price = price
        self.sizes = sizes
        self.createdAt = createdAt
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
                        if let urlString = item.imageURL,
                           let url = URL(string: urlString),
                           !urlString.isEmpty {

                            AsyncImage(url: url) { phase in
                                switch phase {
                                case .empty:
                                    Color.gray
                                        .frame(width: 64, height: 64)
                                        .cornerRadius(8)
                                case .success(let img):
                                    img.resizable()
                                        .scaledToFill()
                                        .frame(width: 64, height: 64)
                                        .clipped()
                                        .cornerRadius(8)
                                case .failure:
                                    Color.red
                                        .frame(width: 64, height: 64)
                                        .cornerRadius(8)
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
                Label("Add \(section.title.replacingOccurrences(of: "Manage ", with: ""))",
                      systemImage: "plus.circle.fill")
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
                    print("Error fetching \(section.collectionName):",
                          error?.localizedDescription ?? "unknown")
                    return
                }

                self.items = snapshot.documents.compactMap { doc -> AdminItem? in
                    let data = doc.data()
                    let title = data["title"] as? String ?? "(no title)"
                    let description = data["description"] as? String ?? ""
                    let imageURL = data["imageURL"] as? String
                    let images = data["images"] as? [String] ?? []
                    let videoURL = data["videoURL"] as? String
                    let price = data["price"] as? Double
                    let sizes = data["sizes"] as? [String] ?? []

                    return AdminItem(
                        id: doc.documentID,
                        title: title,
                        description: description,
                        imageURL: imageURL,
                        images: images,
                        videoURL: videoURL,
                        price: price,
                        sizes: sizes
                    )
                }
            }
    }

    // MARK: - Delete (Firestore + Storage files)
    func deleteItems(at offsets: IndexSet) {
        let db = Firestore.firestore()
        let storage = Storage.storage()

        offsets.forEach { index in
            let item = items[index]
            let docRef = db.collection(section.collectionName).document(item.id)

            // 1️⃣ Delete main image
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

            // 2️⃣ Delete extra gallery images
            for urlString in item.images {
                guard urlString.contains("firebasestorage.app") else {
                    print("⚠️ Skipped deleting extra image from old bucket:", urlString)
                    continue
                }
                let imgRef = storage.reference(forURL: urlString)
                imgRef.delete { error in
                    if let error = error {
                        print("⚠️ Extra image delete failed:", error.localizedDescription)
                    }
                }
            }

            // 3️⃣ Delete video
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

            // 4️⃣ Delete Firestore document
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

// MARK: - Add Item View
struct AddItemView: View {
    let section: AdminSection
    @Binding var items: [AdminItem]
    @Environment(\.dismiss) var dismiss
    
    @State private var title = ""
    @State private var description = ""
    
    // Images
    @State private var mainImage: UIImage? = nil
    @State private var extraImages: [UIImage] = []
    @State private var showMainImagePicker = false
    @State private var showExtraImagesPicker = false
    
    // Video
    @State private var video: URL? = nil
    @State private var showVideoPicker = false
    
    // Shop-only
    @State private var price: String = ""
    @State private var selectedSizes: [String] = []
    
    @State private var isUploading = false

    // Phase 0.5: surfaces upload failures to the operator. Previously a failed media
    // upload was coalesced to an empty string and the item saved anyway, so content was
    // published with no image and the operator was shown success.
    // See docs/STORAGE_ASSESSMENT.md §5.2.
    @State private var errorMessage: String?

    private let allSizes = ["XS", "S", "M", "L", "XL", "XXL"]

    /// Result of an optional media upload.
    ///
    /// The previous code used `String?` for this, which conflated two very different
    /// outcomes: "the operator selected no media" and "the upload failed". Both arrived
    /// as `nil` and both were written to Firestore as `""`. This makes the distinction
    /// explicit so a failure can abort the save.
    private enum MediaUploadOutcome {
        case notProvided
        case uploaded(String)
        case failed

        var urlString: String {
            if case .uploaded(let url) = self { return url }
            return ""
        }

        var didFail: Bool {
            if case .failed = self { return true }
            return false
        }
    }
    
    var body: some View {
        NavigationView {
            Form {
                // DETAILS
                Section(header: Text("Details")) {
                    TextField("Title", text: $title)
                    TextEditor(text: $description)
                        .frame(height: 120)
                }
                
                // MAIN IMAGE
                Section(header: Text("Main Image (shown in shop list)")) {
                    if let img = mainImage {
                        Image(uiImage: img)
                            .resizable()
                            .scaledToFit()
                            .frame(height: 150)
                    }
                    Button("Select Main Image") { showMainImagePicker = true }
                }
                
                // EXTRA IMAGES (for gallery – especially shop)
                Section(header: Text("Extra Images (gallery inside item details)")) {
                    ScrollView(.horizontal, showsIndicators: false) {
                        HStack(spacing: 8) {
                            ForEach(extraImages, id: \.self) { img in
                                Image(uiImage: img)
                                    .resizable()
                                    .scaledToFill()
                                    .frame(width: 90, height: 90)
                                    .clipped()
                                    .cornerRadius(10)
                            }
                            
                            Button {
                                showExtraImagesPicker = true
                            } label: {
                                VStack {
                                    Image(systemName: "plus")
                                        .font(.title2)
                                    Text("Add Images")
                                        .font(.footnote)
                                }
                                .frame(width: 90, height: 90)
                                .background(Color(.secondarySystemBackground))
                                .cornerRadius(10)
                            }
                        }
                    }
                }
                
                // VIDEO (only for .videos)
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
                
                // SHOP-ONLY: PRICE + SIZES
                if section == .shop {
                    Section(header: Text("Price")) {
                        TextField("Price (e.g. 150)", text: $price)
                            .keyboardType(.decimalPad)
                    }
                    
                    Section(header: Text("Available Sizes")) {
                        ForEach(allSizes, id: \.self) { size in
                            Toggle(size, isOn: Binding(
                                get: { selectedSizes.contains(size) },
                                set: { newValue in
                                    if newValue {
                                        selectedSizes.append(size)
                                    } else {
                                        selectedSizes.removeAll { $0 == size }
                                    }
                                }
                            ))
                        }
                    }
                }
            }
            .navigationTitle("Add \(section.title.replacingOccurrences(of: "Manage ", with: ""))")
            .toolbar {
                // SAVE BUTTON
                ToolbarItem(placement: .confirmationAction) {
                    if isUploading {
                        ProgressView()
                    } else {
                        Button("Save") { saveItem() }
                            .disabled(title.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                    }
                }
                
                // CANCEL BUTTON
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") { dismiss() }
                }
            }
            .sheet(isPresented: $showMainImagePicker) {
                ImagePicker(selectedImage: $mainImage)
            }
            .sheet(isPresented: $showExtraImagesPicker) {
                MultiImagePicker(selectedImages: $extraImages)
            }
            .sheet(isPresented: $showVideoPicker) {
                VideoPicker(selectedVideoURL: $video)
            }
            // Phase 0.5: media-upload and save failures are now surfaced instead of
            // being printed to a console nobody reads.
            .alert(
                "Couldn't save",
                isPresented: Binding(
                    get: { errorMessage != nil },
                    set: { if !$0 { errorMessage = nil } }
                )
            ) {
                Button("OK") { errorMessage = nil }
            } message: {
                Text(errorMessage ?? "Unknown error")
            }
        }
    }

    // MARK: - Save item to Firestore
    func saveItem() {
        isUploading = true
        let db = Firestore.firestore()

        func uploadMainImageIfNeeded(completion: @escaping (MediaUploadOutcome) -> Void) {
            guard let img = mainImage else {
                completion(.notProvided)
                return
            }
            uploadImage(img) { url in
                completion(url.map { MediaUploadOutcome.uploaded($0) } ?? .failed)
            }
        }

        func uploadVideoIfNeeded(completion: @escaping (MediaUploadOutcome) -> Void) {
            guard let file = video else {
                completion(.notProvided)
                return
            }
            uploadVideo(file) { url in
                completion(url.map { MediaUploadOutcome.uploaded($0) } ?? .failed)
            }
        }

        func uploadExtraImagesIfNeeded(completion: @escaping ([String]) -> Void) {
            uploadExtraImages(extraImages, completion: completion)
        }

        /// Abort the save, tell the operator why, and leave nothing behind in Firestore.
        func abort(_ reason: String) {
            isUploading = false
            errorMessage = reason
        }

        uploadMainImageIfNeeded { mainOutcome in
            if mainOutcome.didFail {
                abort("The main image failed to upload, so nothing was saved. "
                    + "Check your connection and try again.")
                return
            }

            uploadVideoIfNeeded { videoOutcome in
                if videoOutcome.didFail {
                    abort("The video failed to upload, so nothing was saved. "
                        + "Check your connection and try again.")
                    return
                }

                uploadExtraImagesIfNeeded { extraURLs in

                    // uploadExtraImages drops failures silently, so compare counts rather
                    // than trusting the array length.
                    if extraURLs.count != extraImages.count {
                        let missing = extraImages.count - extraURLs.count
                        abort("\(missing) of \(extraImages.count) extra images failed to "
                            + "upload, so nothing was saved. Please try again.")
                        return
                    }

                    // Base data
                    var data: [String: Any] = [
                        "title": title,
                        "description": description,
                        "imageURL": mainOutcome.urlString,
                        "images": extraURLs,
                        "videoURL": videoOutcome.urlString,
                        "createdAt": Timestamp(date: Date())
                    ]
                    
                    if section == .shop {
                        if let priceValue = Double(price) {
                            data["price"] = priceValue
                        }
                        data["sizes"] = selectedSizes
                    }
                    
                    var ref: DocumentReference?
                    
                    ref = db.collection(section.collectionName)
                        .addDocument(data: data) { error in
                            isUploading = false

                            if let error = error {
                                // Previously this returned silently, leaving the sheet open
                                // with no explanation.
                                errorMessage = "Failed to save: \(error.localizedDescription)"
                                return
                            }

                            if let id = ref?.documentID {
                                let newItem = AdminItem(
                                    id: id,
                                    title: title,
                                    description: description,
                                    imageURL: mainOutcome.urlString.isEmpty ? nil : mainOutcome.urlString,
                                    images: extraURLs,
                                    videoURL: videoOutcome.urlString.isEmpty ? nil : videoOutcome.urlString,
                                    price: section == .shop ? Double(price) : nil,
                                    sizes: selectedSizes
                                )

                                items.insert(newItem, at: 0)
                            }

                            dismiss()
                        }
                }
            }
        }
    }
    
    // MARK: - Upload main/extra images
    
    func uploadImage(_ image: UIImage, completion: @escaping (String?) -> Void) {
        let ref = Storage.storage().reference()
            .child("\(section.collectionName)/images/\(UUID().uuidString).jpg")
        
        guard let data = image.jpegData(compressionQuality: 0.8) else {
            print("❌ Image compression failed")
            completion(nil)
            return
        }
        
        ref.putData(data, metadata: nil) { _, error in
            if let error = error {
                print("❌ Image upload error:", error.localizedDescription)
                completion(nil)
                return
            }
            
            ref.downloadURL { url, _ in
                completion(url?.absoluteString)
            }
        }
    }
    
    /// Upload multiple extra images, return array of URLs
    func uploadExtraImages(_ images: [UIImage], completion: @escaping ([String]) -> Void) {
        guard !images.isEmpty else {
            completion([])
            return
        }
        
        let storage = Storage.storage()
        var urls: [String] = []
        let group = DispatchGroup()
        
        for img in images {
            group.enter()
            
            let ref = storage.reference()
                .child("\(section.collectionName)/images/\(UUID().uuidString).jpg")
            
            guard let data = img.jpegData(compressionQuality: 0.8) else {
                print("❌ Extra image compression failed")
                group.leave()
                continue
            }
            
            ref.putData(data, metadata: nil) { _, error in
                if let error = error {
                    print("❌ Extra image upload error:", error.localizedDescription)
                    group.leave()
                    return
                }
                
                ref.downloadURL { url, _ in
                    if let urlStr = url?.absoluteString {
                        urls.append(urlStr)
                    }
                    group.leave()
                }
            }
        }
        
        group.notify(queue: .main) {
            completion(urls)
        }
    }
    
    // MARK: - Upload video
    func uploadVideo(_ videoURL: URL, completion: @escaping (String?) -> Void) {
        let storage = Storage.storage(url: "gs://bnei-sakhnin.firebasestorage.app")
        let ref = storage.reference()
            .child("\(section.collectionName)/videos/\(UUID().uuidString).mp4")
        
        let metadata = StorageMetadata()
        metadata.contentType = "video/mp4"
        
        ref.putFile(from: videoURL, metadata: metadata) { _, error in
            if let error = error {
                print("❌ Video upload failed:", error.localizedDescription)
                completion(nil)
                return
            }
            
            ref.downloadURL { url, _ in
                completion(url?.absoluteString)
            }
        }
    }
    
    
    // MARK: - Single ImagePicker (main image)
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
        
        func updateUIViewController(_ uiViewController: UIImagePickerController, context: Context) { }
        
        func makeCoordinator() -> Coordinator { Coordinator(self) }
        
        class Coordinator: NSObject, UINavigationControllerDelegate, UIImagePickerControllerDelegate {
            let parent: ImagePicker
            init(_ parent: ImagePicker) { self.parent = parent }
            
            func imagePickerController(
                _ picker: UIImagePickerController,
                didFinishPickingMediaWithInfo info: [UIImagePickerController.InfoKey : Any]
            ) {
                if let edited = info[.editedImage] as? UIImage {
                    parent.selectedImage = edited
                } else if let original = info[.originalImage] as? UIImage {
                    parent.selectedImage = original
                }
                picker.dismiss(animated: true)
            }
            
            func imagePickerControllerDidCancel(_ picker: UIImagePickerController) {
                picker.dismiss(animated: true)
            }
        }
    }
    
    // MARK: - MultiImagePicker (extra gallery images)
    struct MultiImagePicker: UIViewControllerRepresentable {
        @Binding var selectedImages: [UIImage]
        @Environment(\.dismiss) var dismiss
        
        func makeUIViewController(context: Context) -> PHPickerViewController {
            var config = PHPickerConfiguration()
            config.filter = .images
            config.selectionLimit = 0   // 0 = unlimited
            
            let picker = PHPickerViewController(configuration: config)
            picker.delegate = context.coordinator
            return picker
        }
        
        func updateUIViewController(_ uiViewController: PHPickerViewController, context: Context) { }
        
        func makeCoordinator() -> Coordinator { Coordinator(self) }
        
        class Coordinator: NSObject, PHPickerViewControllerDelegate {
            let parent: MultiImagePicker
            init(_ parent: MultiImagePicker) { self.parent = parent }
            
            func picker(_ picker: PHPickerViewController, didFinishPicking results: [PHPickerResult]) {
                guard !results.isEmpty else {
                    picker.dismiss(animated: true)
                    return
                }
                
                let group = DispatchGroup()
                var newImages: [UIImage] = []
                
                for result in results {
                    if result.itemProvider.canLoadObject(ofClass: UIImage.self) {
                        group.enter()
                        result.itemProvider.loadObject(ofClass: UIImage.self) { object, error in
                            defer { group.leave() }
                            if let img = object as? UIImage {
                                newImages.append(img)
                            }
                        }
                    }
                }
                
                group.notify(queue: .main) {
                    self.parent.selectedImages.append(contentsOf: newImages)
                    picker.dismiss(animated: true)
                }
            }
        }
    }
    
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

                provider.loadItem(forTypeIdentifier: "public.movie", options: nil) { item, error in

                    if let error = error {
                        print("❌ Failed to load video:", error.localizedDescription)
                        DispatchQueue.main.async { picker.dismiss(animated: true) }
                        return
                    }

                    guard let sourceURL = item as? URL else {
                        print("❌ Could not cast loaded movie to URL")
                        DispatchQueue.main.async { picker.dismiss(animated: true) }
                        return
                    }

                    let tempURL = URL(fileURLWithPath: NSTemporaryDirectory())
                        .appendingPathComponent(UUID().uuidString + ".mp4")

                    do {
                        try FileManager.default.copyItem(at: sourceURL, to: tempURL)
                        DispatchQueue.main.async {
                            self.parent.selectedVideoURL = tempURL
                            picker.dismiss(animated: true)
                        }
                    } catch {
                        print("⚠️ Copy failed — using original URL:", error.localizedDescription)
                        DispatchQueue.main.async {
                            self.parent.selectedVideoURL = sourceURL
                            picker.dismiss(animated: true)
                        }
                    }
                }
            }
        }
    }
}
