import SwiftUI
import FirebaseAuth
import FirebaseFirestore

struct ProfileDetails: View {
    @State private var username: String = ""
    @State private var dateOfBirth: String = ""
    @State private var isLoading = true
    @State private var errorMessage: String?

    var body: some View {
        VStack(spacing: 20) {
            if isLoading {
                ProgressView("Loading profile...")
            } else if let errorMessage = errorMessage {
                Text("Error: \(errorMessage)")
                    .foregroundColor(.red)
            } else {
                VStack(alignment: .leading, spacing: 12) {
                    Text("Username: \(username)")
                        .font(.title2)
                        .fontWeight(.semibold)
                    Text("Date of Birth: \(dateOfBirth)")
                        .font(.body)
                }
            }

            Spacer()

            Button(action: {
                do {
                    try Auth.auth().signOut()
                    print("User signed out successfully.")
                    // Ideally, notify your app to update login state here
                    // e.g. via EnvironmentObject or callback
                } catch let signOutError as NSError {
                    print("Error signing out: %@", signOutError)
                }
            }) {
                Text("Log Out")
                    .foregroundColor(.red)
                    .padding()
                    .frame(maxWidth: .infinity)
                    .background(Color(.systemGray6))
                    .cornerRadius(8)
            }
        }
        .padding()
        .onAppear {
            fetchUserProfile()
        }
    }

    func fetchUserProfile() {
        guard let uid = Auth.auth().currentUser?.uid else {
            errorMessage = "User not logged in."
            isLoading = false
            return
        }

        let db = Firestore.firestore()
        db.collection("users").document(uid).getDocument { document, error in
            if let error = error {
                errorMessage = error.localizedDescription
                isLoading = false
                return
            }

            if let document = document, document.exists {
                let data = document.data()
                username = data?["username"] as? String ?? "N/A"

                if let dobTimestamp = data?["dateOfBirth"] as? Timestamp {
                    let date = dobTimestamp.dateValue()
                    let formatter = DateFormatter()
                    formatter.dateStyle = .medium
                    dateOfBirth = formatter.string(from: date)
                } else if let dobString = data?["dateOfBirth"] as? String {
                    dateOfBirth = dobString
                } else {
                    dateOfBirth = "N/A"
                }

                isLoading = false
            } else {
                errorMessage = "Profile data not found."
                isLoading = false
            }
        }
    }
}
