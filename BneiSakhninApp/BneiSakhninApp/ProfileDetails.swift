import SwiftUI
import PhotosUI
import FirebaseAuth
import FirebaseFirestore
import FirebaseStorage
import UIKit
import UserNotifications

// MARK: - Admin config (email list detection)
private let ADMIN_EMAILS: Set<String> = [
    "yazanbasher2012@gmail.com",
    "bnei.sakhnin.91@gmail.com"
]

// MARK: - Photo-only hero header (no title, no red line)
struct ProfileHeroHeader: View {
    var height: CGFloat = 190
    var body: some View {
        Image("FansBg")
            .resizable()
            .scaledToFill()
            .frame(height: height)
            .clipped()
            .overlay(
                LinearGradient(
                    colors: [Color.black.opacity(0.40),
                             Color.black.opacity(0.20),
                             Color.black.opacity(0.45)],
                    startPoint: .top, endPoint: .bottom
                )
            )
            .frame(maxWidth: .infinity)
            .ignoresSafeArea(edges: .horizontal)
    }
}

// MARK: - Profile Details (Layout A) + Admin Mode button
struct ProfileDetails: View {
    @Environment(\.dismiss) private var dismiss

    // Admin mode UI state
    @AppStorage("isAdminMode") private var isAdminMode: Bool = false
    @State private var isAdminAccount: Bool = false

    // Shown on screen (no username label): First/Last name + DOB text
    @State private var firstName: String = ""
    @State private var lastName: String = ""
    @State private var dateOfBirthText: String = ""
    @State private var dobDate: Date? = nil

    // Stored but not displayed here
    @State private var username: String = ""
    @State private var gender: String = ""   // "male"/"female"
    @State private var phone: String = ""

    // Photo
    @State private var photoURL: String? = nil
    @State private var selectedPhotoItem: PhotosPickerItem?
    @State private var selectedImageData: Data?
    @State private var isUploadingPhoto = false

    // Loading/error
    @State private var isLoading = true
    @State private var errorMessage: String?

    var body: some View {
        NavigationStack {
            ZStack {
                ScrollView {
                    VStack(spacing: 0) {

                        // 1) Photo header only
                        ProfileHeroHeader(height: 190)

                        // 2) Avatar overlapping the header
                        ZStack(alignment: .bottomTrailing) {
                            Group {
                                if let data = selectedImageData, let ui = UIImage(data: data) {
                                    Image(uiImage: ui).resizable()
                                } else if let urlStr = photoURL,
                                          let url = URL(string: urlStr), !urlStr.isEmpty {
                                    AsyncImage(url: url) { phase in
                                        switch phase {
                                        case .empty: ProgressView()
                                        case .success(let image): image.resizable()
                                        case .failure: Image("Sakhnin").resizable()
                                        @unknown default: Image("Sakhnin").resizable()
                                        }
                                    }
                                } else {
                                    Image("Sakhnin").resizable() // default logo
                                }
                            }
                            .scaledToFill()
                            .frame(width: 140, height: 140)
                            .clipShape(Circle())
                            .overlay(Circle().stroke(.white, lineWidth: 6))
                            .shadow(radius: 6)
                            .overlay {
                                if isUploadingPhoto {
                                    ZStack {
                                        Color.black.opacity(0.25).clipShape(Circle())
                                        ProgressView().progressViewStyle(.circular)
                                    }
                                }
                            }

                            PhotosPicker(selection: $selectedPhotoItem, matching: .images) {
                                Image(systemName: "camera.fill")
                                    .font(.system(size: 16, weight: .bold))
                                    .padding(10)
                                    .background(Color("RedSakh"))
                                    .foregroundColor(.white)
                                    .clipShape(Circle())
                                    .shadow(radius: 1)
                            }
                            .padding(6)
                        }
                        .offset(y: -70)
                        .padding(.bottom, -70)

                        // 3) Content
                        VStack(spacing: 20) {
                            if isLoading {
                                ProgressView("Loading profile...")
                            } else if let errorMessage {
                                Text("Error: \(errorMessage)")
                                    .foregroundColor(.red)
                                    .multilineTextAlignment(.center)
                                    .padding(.horizontal)
                            } else {
                                // Neat card with compact name gap + DOB pill (Layout A)
                                Card {
                                    VStack(alignment: .leading, spacing: 10) {
                                        HStack(spacing: 8) {
                                            if !firstName.isEmpty {
                                                Text(firstName)
                                                    .font(.title2.weight(.semibold))
                                            }
                                            if !lastName.isEmpty {
                                                Text(lastName)
                                                    .font(.title2.weight(.semibold))
                                            }
                                        }

                                        if !dateOfBirthText.isEmpty {
                                            HStack(spacing: 8) {
                                                Image(systemName: "calendar")
                                                    .font(.footnote.weight(.semibold))
                                                Text(dateOfBirthText)
                                                    .font(.subheadline.weight(.medium))
                                            }
                                            .padding(.vertical, 8)
                                            .padding(.horizontal, 12)
                                            .background(
                                                Capsule().fill(Color("RedSakh").opacity(0.12))
                                            )
                                            .foregroundColor(Color("RedSakh"))
                                        }
                                    }
                                }

                                // MANAGE PROFILE
                                if let uid = Auth.auth().currentUser?.uid {
                                    NavigationLink {
                                        ManageProfileView(
                                            uid: uid,
                                            initialUsername: username,
                                            initialFirstName: firstName,
                                            initialLastName: lastName,
                                            initialGender: gender,
                                            initialPhone: phone,
                                            initialDOB: dobDate
                                        ) { newUsername, newFirst, newLast, newDOB, newGender, newPhone in
                                            // reflect changes locally
                                            username  = newUsername
                                            firstName = newFirst
                                            lastName  = newLast
                                            gender    = newGender
                                            phone     = newPhone
                                            dobDate   = newDOB
                                            let f = DateFormatter(); f.dateStyle = .medium
                                            dateOfBirthText = f.string(from: newDOB)

                                            // Schedule/refresh yearly birthday notification at 12:00
                                            let fullName = [newFirst, newLast].filter { !$0.isEmpty }.joined(separator: " ")
                                            Task { await BirthdayNotifier.scheduleBirthday(for: newDOB, fullName: fullName, uid: uid) }
                                        }
                                    } label: {
                                        HStack(spacing: 8) {
                                            Image(systemName: "pencil")
                                            Text("MANAGE PROFILE")
                                                .fontWeight(.semibold)
                                        }
                                        .foregroundColor(.white)
                                        .frame(maxWidth: .infinity)
                                        .padding(.vertical, 14)
                                        .background(Capsule().fill(Color("RedSakh")))
                                    }
                                }

                                // MY TICKETS
                                NavigationLink {
                                    MyTicketsView()
                                } label: {
                                    HStack(spacing: 8) {
                                        Image(systemName: "ticket")
                                        Text("MY TICKETS")
                                            .fontWeight(.semibold)
                                    }
                                    .foregroundColor(.white)
                                    .frame(maxWidth: .infinity)
                                    .padding(.vertical, 14)
                                    .background(Capsule().fill(Color("RedSakh")))
                                }
                            }

                            // LOG OUT
                            Button(action: signOut) {
                                Text("LOG OUT")
                                    .fontWeight(.semibold)
                                    .foregroundColor(.black)
                                    .frame(maxWidth: .infinity)
                                    .padding(.vertical, 14)
                                    .background(
                                        RoundedRectangle(cornerRadius: 24)
                                            .stroke(Color.black, lineWidth: 2)
                                    )
                            }
                            .padding(.top, 12)
                        }
                        .padding()
                    }
                }

                // ADMIN MODE floating button + sheet (email list detection)
                if isAdminAccount {
                    VStack {
                        HStack {
                            Spacer()
                            Button {
                                isAdminMode = true
                            } label: {
                                HStack(spacing: 8) {
                                    Image(systemName: "shield.lefthalf.fill")
                                    Text("Admin Mode")
                                }
                                .font(.system(size: 14, weight: .semibold))
                                .foregroundColor(.white)
                                .padding(.horizontal, 12)
                                .padding(.vertical, 8)
                                .background(Capsule().fill(Color("RedSakh")))
                                .shadow(radius: 3)
                            }
                            .padding([.top, .trailing], 10)
                        }
                        Spacer()
                    }
                    .sheet(isPresented: $isAdminMode) {
                        // Ensure AdminDashboardView exists in your project.
                        AdminDashboardView()
                    }
                }
            }
            .onAppear {
                Task { _ = await BirthdayNotifier.requestAuthorizationIfNeeded() }
                fetchUserProfile()
            }
            .onChange(of: selectedPhotoItem) { newItem in
                Task {
                    guard let newItem else { return }
                    if let data = try? await newItem.loadTransferable(type: Data.self) {
                        selectedImageData = data
                        await uploadSelectedPhotoIfPossible()
                    }
                }
            }
        }
    }

    // MARK: - Upload avatar
    @MainActor
    private func uploadSelectedPhotoIfPossible() async {
        guard let uid = Auth.auth().currentUser?.uid,
              let data = selectedImageData else { return }

        isUploadingPhoto = true
        defer { isUploadingPhoto = false }

        // Resize + compress
        let payload: Data
        if let ui = UIImage(data: data) {
            let resized = ui.resized(maxDimension: 900)
            payload = resized.jpegData(compressionQuality: 0.85) ?? data
        } else {
            payload = data
        }

        let ref = Storage.storage().reference()
            .child("users/\(uid)/profile.jpg")
        let metadata = StorageMetadata()
        metadata.contentType = "image/jpeg"

        do {
            _ = try await ref.putDataAsync(payload, metadata: metadata)
            let url = try await ref.downloadURL()
            try await Firestore.firestore().collection("users").document(uid)
                .setData(["photoURL": url.absoluteString], merge: true)
            photoURL = url.absoluteString
        } catch {
            errorMessage = "Failed to upload photo: \(error.localizedDescription)"
        }
    }

    // MARK: - Fetch profile (email list admin detection)
    private func fetchUserProfile() {
        guard let uid = Auth.auth().currentUser?.uid else {
            errorMessage = "User not logged in."
            isLoading = false
            return
        }

        // Admin by email list
        // Check admin status from Firestore (not hardcoded)
        if let email = Auth.auth().currentUser?.email?.lowercased() {
            Firestore.firestore().collection("adminEmails").document(email).getDocument { doc, error in
                if let doc, doc.exists {
                    isAdminAccount = true
                } else {
                    isAdminAccount = false
                    isAdminMode = false
                }
            }
        } else {
            isAdminAccount = false
            isAdminMode = false
        }

        Firestore.firestore().collection("users").document(uid).getDocument { document, error in
            defer { isLoading = false }
            if let error = error {
                errorMessage = error.localizedDescription
                return
            }

            guard let document, document.exists, let data = document.data() else {
                errorMessage = "Profile data not found."
                return
            }

            // Load all fields
            username  = data["username"]  as? String ?? ""
            firstName = data["firstName"] as? String ?? ""
            lastName  = data["lastName"]  as? String ?? ""
            gender    = data["gender"]    as? String ?? ""
            phone     = data["phone"]     as? String ?? ""

            if let dobTimestamp = data["dateOfBirth"] as? Timestamp {
                let date = dobTimestamp.dateValue()
                dobDate = date
                let f = DateFormatter(); f.dateStyle = .medium
                dateOfBirthText = f.string(from: date)
            } else if let dobString = data["dateOfBirth"] as? String {
                dateOfBirthText = dobString
                dobDate = nil
            } else {
                dateOfBirthText = ""
                dobDate = nil
            }

            photoURL = data["photoURL"] as? String

            // Schedule/refresh yearly birthday notification at 12:00 if DOB is available
            if let dob = dobDate {
                let fullName = [firstName, lastName].filter { !$0.isEmpty }.joined(separator: " ")
                Task { await BirthdayNotifier.scheduleBirthday(for: dob, fullName: fullName, uid: uid) }
            }
        }
    }

    // MARK: - Sign out (clear state and pop)
    private func signOut() {
        let oldUID = Auth.auth().currentUser?.uid
        do {
            try Auth.auth().signOut()

            if let oldUID { BirthdayNotifier.cancel(for: oldUID) }

            // Clear local UI state
            username = ""; firstName = ""; lastName = ""; gender = ""; phone = ""
            dateOfBirthText = ""; dobDate = nil
            photoURL = nil; selectedImageData = nil
            isLoading = false; errorMessage = nil
            isAdminMode = false
            isAdminAccount = false

            DispatchQueue.main.async { dismiss() }

            print("User signed out successfully.")
        } catch {
            print("Error signing out: \(error)")
        }
    }
}

// MARK: - Manage Profile (kept with full form; gender = enum -> rawValue to Firestore)
struct ManageProfileView: View {
    let uid: String
    let initialUsername: String
    let initialFirstName: String
    let initialLastName: String
    let initialGender: String?   // "male"/"female"
    let initialPhone: String?
    let initialDOB: Date?
    /// onSaved(username, firstName, lastName, dob, gender, phone)
    var onSaved: (String, String, String, Date, String, String) -> Void
    var isFirstTimeSetup: Bool = false      // 👈 new flag here

    @Environment(\.dismiss) private var dismiss

    @State private var username: String
    @State private var firstName: String
    @State private var lastName: String
    @State private var dob: Date
    @State private var gender: Gender = .male
    @State private var phone: String

    @State private var saving = false
    @State private var error: String?
    @FocusState private var focusField: Field?
    @State private var showDatePickerSheet = false

    enum Field { case username, firstName, lastName, phone }

    enum Gender: String, CaseIterable, Identifiable {
        case male, female
        var id: String { rawValue }
        var label: String { self == .male ? "Male" : "Female" }
    }

    init(
        uid: String,
        initialUsername: String,
        initialFirstName: String,
        initialLastName: String,
        initialGender: String?,
        initialPhone: String?,
        initialDOB: Date?,
        isFirstTimeSetup: Bool = false,   // 👈 added here (BEFORE onSaved)
        onSaved: @escaping (String, String, String, Date, String, String) -> Void
    ) {
        self.uid = uid
        self.initialUsername = initialUsername
        self.initialFirstName = initialFirstName
        self.initialLastName = initialLastName
        self.initialGender = initialGender
        self.initialPhone = initialPhone
        self.initialDOB = initialDOB
        self.isFirstTimeSetup = isFirstTimeSetup   // 👈 store it
        self.onSaved = onSaved

        _username  = State(initialValue: initialUsername)
        _firstName = State(initialValue: initialFirstName)
        _lastName  = State(initialValue: initialLastName)
        _phone     = State(initialValue: initialPhone ?? "")
        _dob       = State(initialValue: initialDOB ?? Date())
        _gender    = State(initialValue: (initialGender?.lowercased() == "female") ? .female : .male)
    }


    private var isUsernameValid: Bool {
        username.trimmingCharacters(in: .whitespacesAndNewlines).count >= 2
    }
    private var isNameValid: Bool {
        !firstName.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty &&
        !lastName.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
    }
    private var formattedDOB: String {
        let f = DateFormatter(); f.dateStyle = .medium; return f.string(from: dob)
    }

    var body: some View {
        VStack(spacing: 0) {
            Color("RedSakh")
                .frame(height: 56)
                .overlay(
                    Text("Manage Profile")
                        .font(.title3.weight(.semibold))
                        .foregroundColor(.white)
                )
                .ignoresSafeArea(edges: .horizontal)

            ScrollView {
                VStack(spacing: 16) {

                    // Username
                    Card {
                        HStack(spacing: 12) {
                            icon("at")
                            VStack(alignment: .leading, spacing: 8) {
                                Text("Username")
                                    .font(.footnote.weight(.semibold))
                                    .foregroundColor(.secondary)
                                TextField("Choose a username", text: $username)
                                    .textInputAutocapitalization(.none)
                                    .autocorrectionDisabled()
                                    .focused($focusField, equals: .username)
                                    .padding(12)
                                    .background(Color(.secondarySystemBackground))
                                    .clipShape(RoundedRectangle(cornerRadius: 12))
                                if !isUsernameValid {
                                    Text("Username must be at least 2 characters.")
                                        .font(.caption).foregroundColor(.red)
                                }
                            }
                        }
                    }

                    // First & Last name
                    Card {
                        HStack(spacing: 12) {
                            icon("person.fill")
                            VStack(alignment: .leading, spacing: 8) {
                                Text("First Name").font(.footnote.weight(.semibold)).foregroundColor(.secondary)
                                TextField("e.g. Yazan", text: $firstName)
                                    .textInputAutocapitalization(.words)
                                    .autocorrectionDisabled()
                                    .focused($focusField, equals: .firstName)
                                    .padding(12)
                                    .background(Color(.secondarySystemBackground))
                                    .clipShape(RoundedRectangle(cornerRadius: 12))

                                Text("Last Name").font(.footnote.weight(.semibold)).foregroundColor(.secondary)
                                TextField("e.g. Shalata", text: $lastName)
                                    .textInputAutocapitalization(.words)
                                    .autocorrectionDisabled()
                                    .focused($focusField, equals: .lastName)
                                    .padding(12)
                                    .background(Color(.secondarySystemBackground))
                                    .clipShape(RoundedRectangle(cornerRadius: 12))

                                if !isNameValid {
                                    Text("Please enter both first and last name.")
                                        .font(.caption).foregroundColor(.red)
                                }
                            }
                        }
                    }

                    // Gender
                    Card {
                        HStack(spacing: 12) {
                            icon("g.circle.fill")
                            VStack(alignment: .leading, spacing: 8) {
                                Text("Gender").font(.footnote.weight(.semibold)).foregroundColor(.secondary)
                                Picker("", selection: $gender) {
                                    ForEach(Gender.allCases) { g in Text(g.label).tag(g) }
                                }
                                .pickerStyle(.segmented)
                            }
                        }
                    }

                    // Phone
                    Card {
                        HStack(spacing: 12) {
                            icon("phone.fill")
                            VStack(alignment: .leading, spacing: 8) {
                                Text("Phone").font(.footnote.weight(.semibold)).foregroundColor(.secondary)
                                TextField("05X-XXXXXXX", text: $phone)
                                    .keyboardType(.phonePad)
                                    .textContentType(.telephoneNumber)
                                    .focused($focusField, equals: .phone)
                                    .padding(12)
                                    .background(Color(.secondarySystemBackground))
                                    .clipShape(RoundedRectangle(cornerRadius: 12))
                            }
                        }
                    }

                    // DOB
                    Card {
                        HStack(spacing: 12) {
                            icon("calendar")
                            VStack(alignment: .leading, spacing: 8) {
                                Text("Date of Birth").font(.footnote.weight(.semibold)).foregroundColor(.secondary)
                                Button { showDatePickerSheet = true } label: {
                                    HStack {
                                        Text(formattedDOB).foregroundColor(.primary)
                                        Spacer()
                                        Image(systemName: "chevron.right").foregroundColor(.secondary)
                                    }
                                    .padding(12)
                                    .background(Color(.secondarySystemBackground))
                                    .clipShape(RoundedRectangle(cornerRadius: 12))
                                }
                            }
                        }
                    }

                    if let error {
                        Text(error).font(.footnote).foregroundColor(.red).padding(.top, 4)
                    }

                    Spacer(minLength: 80)
                }
                .padding()
            }
        }
        .safeAreaInset(edge: .bottom) {
            HStack(spacing: 12) {
                if !isFirstTimeSetup {
                    Button { dismiss() } label: {
                        Text("Cancel")
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 14)
                            .background(
                                RoundedRectangle(cornerRadius: 14)
                                    .stroke(Color.gray.opacity(0.4), lineWidth: 1)
                            )
                    }
                }

                Button(action: save) {
                    HStack(spacing: 8) {
                        if saving { ProgressView() }
                        Text(isFirstTimeSetup ? "Save & Continue" : "Save Changes").bold()
                    }
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 14)
                    .background(
                        RoundedRectangle(cornerRadius: 14)
                            .fill((isUsernameValid && isNameValid) ? Color("RedSakh") : Color.gray.opacity(0.4))
                    )
                    .foregroundColor(.white)
                }
                .disabled(!(isUsernameValid && isNameValid) || saving)
            }
            .padding(.horizontal)
            .padding(.vertical, 10)
            .background(.ultraThinMaterial)
        }

        .sheet(isPresented: $showDatePickerSheet) {
            VStack {
                HStack {
                    Button("Cancel") { showDatePickerSheet = false }
                    Spacer()
                    Button("Done") { showDatePickerSheet = false }.bold()
                }
                .padding()
                Divider()
                DatePicker("Date of Birth", selection: $dob, displayedComponents: .date)
                    .datePickerStyle(.wheel)
                    .labelsHidden()
                    .frame(maxWidth: .infinity)
                    .padding(.vertical)
            }
            .presentationDetents([.height(340)])
        }
        .onTapGesture { focusField = nil }
    }

    private func save() {
        focusField = nil
        guard isUsernameValid && isNameValid else { return }
        saving = true
        error = nil

        let data: [String: Any] = [
            "username":  username.trimmingCharacters(in: .whitespacesAndNewlines),
            "firstName": firstName.trimmingCharacters(in: .whitespacesAndNewlines),
            "lastName":  lastName.trimmingCharacters(in: .whitespacesAndNewlines),
            "gender":    gender.rawValue,
            "phone":     phone.trimmingCharacters(in: .whitespacesAndNewlines),
            "dateOfBirth": Timestamp(date: dob)
        ]

        Firestore.firestore().collection("users").document(uid).setData(data, merge: true) { err in
            saving = false
            if let err {
                error = err.localizedDescription
                UINotificationFeedbackGenerator().notificationOccurred(.error)
                return
            }
            UINotificationFeedbackGenerator().notificationOccurred(.success)
            onSaved(username, firstName, lastName, dob, gender.rawValue, phone)
            dismiss()
        }
    }

    @ViewBuilder
    private func icon(_ name: String) -> some View {
        Image(systemName: name)
            .font(.title3.weight(.semibold))
            .foregroundColor(Color("RedSakh"))
            .frame(width: 34, height: 34)
            .background(Color("RedSakh").opacity(0.12))
            .clipShape(RoundedRectangle(cornerRadius: 10))
    }
}

// MARK: - My Tickets (placeholder destination)
struct MyTicketsView: View {
    var body: some View {
        VStack(spacing: 16) {
            Text("My Tickets").font(.title2).bold()
            Text("Your purchased tickets will appear here.")
                .foregroundColor(.secondary)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Color(.systemBackground))
        .navigationTitle("My Tickets")
        .padding()
    }
}

// MARK: - Card container used in ManageProfileView
private struct Card<Content: View>: View {
    @ViewBuilder var content: Content
    var body: some View {
        VStack(alignment: .leading, spacing: 12) { content }
            .padding(16)
            .background(
                RoundedRectangle(cornerRadius: 18)
                    .fill(Color(.systemBackground))
                    .shadow(color: .black.opacity(0.06), radius: 10, y: 5)
            )
    }
}

// MARK: - Helpers
private extension UIImage {
    func resized(maxDimension: CGFloat) -> UIImage {
        let scale = min(maxDimension / size.width, maxDimension / size.height, 1)
        if scale == 1 { return self }
        let newSize = CGSize(width: size.width * scale, height: size.height * scale)
        UIGraphicsBeginImageContextWithOptions(newSize, false, 1.0)
        draw(in: CGRect(origin: .zero, size: newSize))
        let img = UIGraphicsGetImageFromCurrentImageContext()
        UIGraphicsEndImageContext()
        return img ?? self
    }
}

// MARK: - Birthday Notifications
struct BirthdayNotifier {
    static func requestAuthorizationIfNeeded() async -> Bool {
        let center = UNUserNotificationCenter.current()
        let settings = await center.notificationSettings()
        if settings.authorizationStatus == .notDetermined {
            do {
                let granted = try await center.requestAuthorization(options: [.alert, .sound, .badge])
                return granted
            } catch { return false }
        }
        return settings.authorizationStatus == .authorized || settings.authorizationStatus == .provisional
    }

    /// Schedule a yearly local notification for month/day at 12:00 local time.
    static func scheduleBirthday(for dob: Date, fullName: String?, uid: String) async {
        guard await requestAuthorizationIfNeeded() else { return }
        let center = UNUserNotificationCenter.current()

        // Always clear any previous birthday notification for this user
        let id = "birthday-\(uid)"
        center.removePendingNotificationRequests(withIdentifiers: [id])

        // Build the trigger: month/day at 12:00
        let cal = Calendar.current
        let comps = cal.dateComponents([.month, .day], from: dob)
        var triggerComps = DateComponents()
        triggerComps.month  = comps.month
        triggerComps.day    = comps.day
        triggerComps.hour   = 23
        triggerComps.minute = 06

        let content = UNMutableNotificationContent()
        let name = (fullName?.trimmingCharacters(in: .whitespacesAndNewlines)).flatMap { $0.isEmpty ? nil : $0 }
        content.title = "🎉 Happy Birthday\(name != nil ? ", \(name!)" : "")!"
        content.body  = "Wishing you a fantastic year ahead."
        content.sound = .default

        let trigger = UNCalendarNotificationTrigger(dateMatching: triggerComps, repeats: true)
        let request = UNNotificationRequest(identifier: id, content: content, trigger: trigger)
        do {
            try await center.add(request)
        } catch {
            print("Failed to schedule birthday notification: \(error)")
        }
    }

    static func cancel(for uid: String) {
        UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: ["birthday-\(uid)"])
    }
}
