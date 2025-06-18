import SwiftUI
import FirebaseFirestore

struct ProfileSetupView: View {
    var userUID: String
    var onComplete: () -> Void

    @State private var username = ""
    @State private var dateOfBirth = Date()
    @State private var isSaving = false
    @State private var errorMessage: String?
    @State private var navigateToMainView = false


    var body: some View {
        VStack(spacing: 20) {
            Text("Setup your profile")
                .font(.title2)
                .fontWeight(.semibold)
            
            TextField("Username", text: $username)
                .textFieldStyle(.roundedBorder)
                .padding(.horizontal)
            
            DatePicker("Date of Birth", selection: $dateOfBirth, displayedComponents: .date)
                .padding(.horizontal)
            
            if let error = errorMessage {
                Text(error)
                    .foregroundColor(.red)
                    .padding(.horizontal)
            }
            
            Button(action: saveProfile) {
                if isSaving {
                    ProgressView()
                        .progressViewStyle(CircularProgressViewStyle())
                } else {
                    Text("Save")
                        .fontWeight(.bold)
                }
            }
            .disabled(username.isEmpty || isSaving)
            .padding()
            .buttonStyle(.borderedProminent)
            
            // Invisible NavigationLink triggered by navigateToMainView
            NavigationLink(destination: MainView1().navigationBarBackButtonHidden(true),
                           isActive: $navigateToMainView) {
                EmptyView()
            }
                           .padding()
        }
    }
    private func saveProfile() {
        isSaving = true
        errorMessage = nil

        // Prepare data to save
        let dobTimestamp = Timestamp(date: dateOfBirth)
        let data: [String: Any] = [
            "username": username,
            "dateOfBirth": dobTimestamp
        ]

        let db = Firestore.firestore()
        db.collection("users").document(userUID).setData(data, merge: true) { error in
            isSaving = false
            if let error = error {
                errorMessage = "Failed to save profile: \(error.localizedDescription)"
                print(errorMessage!)
            } else {
                navigateToMainView = true
            }
        }
    }
}
