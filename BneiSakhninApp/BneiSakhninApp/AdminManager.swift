import SwiftUI
import Firebase
import FirebaseAuth
import GoogleSignIn
import GoogleSignInSwift
import AuthenticationServices
import CryptoKit
import Inject
import FacebookCore
import FacebookLogin

class AdminManager: ObservableObject {
    @Published var isAdmin: Bool = false

    // Add here the emails allowed to access admin mode
    private let adminEmails = [
        "yazanbasher2012@gmail.com",
        "bnei.sakhnin.91@gmail.com"
    ]

    init() {
        checkIfAdmin()
    }

    func checkIfAdmin() {
        if let user = Auth.auth().currentUser {
            isAdmin = adminEmails.contains(user.email ?? "")
        } else {
            isAdmin = false
        }
    }

    func signOut() {
        try? Auth.auth().signOut()
        isAdmin = false
    }
}
