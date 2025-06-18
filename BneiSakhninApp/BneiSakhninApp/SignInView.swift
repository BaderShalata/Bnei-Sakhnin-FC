import SwiftUI
import Firebase
import FirebaseAuth
import GoogleSignIn
import GoogleSignInSwift
import AuthenticationServices
import CryptoKit
import Inject

struct SignInView: View {
    @ObserveInjection var inject
    @State private var email = ""
    @State private var password = ""
    @State private var isLoggedIn = false
    @State private var currentNonce: String?
    
    @State private var showProfileSetup = false
    @State private var userUID: String? = nil
    
    var body: some View {
        NavigationStack {
            VStack {
                Image("Sakhnin")
                    .resizable()
                    .aspectRatio(contentMode: .fit)
                    .frame(width: 200, height: 200)
                    .padding(.bottom, 23)
                
                Text("Sign In")
                    .fontWeight(.heavy)
                
                VStack(spacing: 24) {
                    InputView(text: $email,
                              title: "Email Address",
                              placeholder: "name@example.com")
                    .autocapitalization(.none)
                    
                    InputView(text: $password,
                              title: "Password",
                              placeholder: "Enter your password",
                              isSecureField: true)
                }
                
                
                // Google Sign-In Button
                Button(action: {
                    signInWithGoogle()
                }) {
                    HStack {
                        Image(systemName: "globe")
                        Text("Sign in with Google")
                            .fontWeight(.medium)
                    }
                    .padding()
                    .frame(maxWidth: .infinity)
                    .background(Color.red)
                    .foregroundColor(.white)
                    .cornerRadius(8)
                }
                .padding(.top, 20)
                
                // Apple Sign In Button
                SignInWithAppleButton(.signIn) { request in
                    let nonce = randomNonceString()
                    currentNonce = nonce
                    request.requestedScopes = [.fullName, .email]
                    request.nonce = sha256(nonce)
                } onCompletion: { result in
                    switch result {
                    case .success(let authResults):
                        if let appleIDCredential = authResults.credential as? ASAuthorizationAppleIDCredential,
                           let nonce = currentNonce {
                            handleAppleSignIn(credential: appleIDCredential, nonce: nonce)
                        }
                    case .failure(let error):
                        print("Apple Sign In Failed: \(error.localizedDescription)")
                    }
                }
                .signInWithAppleButtonStyle(.black)
                .frame(height: 50)
                .padding(.top, 20)
                
                Spacer()
                
                HStack {
                    Text("Don't have an account?")
                    NavigationLink("Sign Up!") {
                        SignUpView()
                    }
                    .fontWeight(.bold)
                    .foregroundColor(Color("RedSakh"))
                }
                
                // NavigationLink triggered programmatically to show profile setup
                NavigationLink(
                    destination: Group {
                        if let uid = userUID {
                            ProfileSetupView(userUID: uid) {
                                showProfileSetup = false
                                isLoggedIn = true
                            }
                        } else {
                            EmptyView()
                        }
                    },
                    isActive: $showProfileSetup
                ) {
                    EmptyView()
                }
                .padding()
            }
            // NavigationLink triggered programmatically to go to MainView when logged in
            NavigationLink(
                destination: MainView1()
                    .navigationBarBackButtonHidden(true),
                isActive: $isLoggedIn
            ) {
                EmptyView()
            }

            .padding()
            .enableInjection()
        }
    }
    
    // MARK: - Sign In Methods
    
    func signInWithGoogle() {
        guard let clientID = FirebaseApp.app()?.options.clientID else { return }
        
        GIDSignIn.sharedInstance.configuration = GIDConfiguration(clientID: clientID)
        
        guard let windowScene = UIApplication.shared.connectedScenes.first as? UIWindowScene,
              let rootVC = windowScene.windows.first?.rootViewController else {
            return
        }
        
        GIDSignIn.sharedInstance.signIn(withPresenting: rootVC) { signInResult, error in
            if let error = error {
                print("Google sign-in error: \(error.localizedDescription)")
                return
            }
            
            guard let user = signInResult?.user,
                  let idToken = user.idToken?.tokenString else {
                print("Missing Google credentials")
                return
            }
            
            let accessToken = user.accessToken.tokenString
            
            let credential = GoogleAuthProvider.credential(withIDToken: idToken,
                                                           accessToken: accessToken)
            
            Auth.auth().signIn(with: credential) { result, error in
                if let error = error {
                    print("Firebase Google login failed: \(error.localizedDescription)")
                } else if let user = result?.user {
                    // Instead of directly setting showProfileSetup = true
                    checkUserProfile(uid: user.uid)  // <-- call your function here
                }
            }
        }
    }
    
    func handleAppleSignIn(credential: ASAuthorizationAppleIDCredential, nonce: String) {
        guard let tokenData = credential.identityToken else {
            print("Unable to fetch identity token")
            return
        }
        
        guard let idTokenString = String(data: tokenData, encoding: .utf8) else {
            print("Unable to serialize token string from data")
            return
        }
        
        let credential = OAuthProvider.credential(
            providerID: .apple,
            idToken: idTokenString,
            rawNonce: nonce,
            accessToken: nil
        )
        
        Auth.auth().signIn(with: credential) { authResult, error in
            if let error = error {
                print("Firebase Apple sign-in failed: \(error.localizedDescription)")
                return
            }
            
            if let user = authResult?.user {
                userUID = user.uid
                showProfileSetup = true
            }
        }
    }
    
    // MARK: - Nonce helpers
    
    func randomNonceString(length: Int = 32) -> String {
        let charset: Array<Character> =
        Array("0123456789ABCDEFGHIJKLMNOPQRSTUVXYZabcdefghijklmnopqrstuvwxyz-._")
        var result = ""
        var remainingLength = length
        
        while remainingLength > 0 {
            let randoms: [UInt8] = (0..<16).map { _ in
                var random: UInt8 = 0
                let errorCode = SecRandomCopyBytes(kSecRandomDefault, 1, &random)
                if errorCode != errSecSuccess {
                    fatalError("Unable to generate nonce")
                }
                return random
            }
            
            randoms.forEach { random in
                if remainingLength == 0 {
                    return
                }
                
                if random < charset.count {
                    result.append(charset[Int(random % UInt8(charset.count))])
                    remainingLength -= 1
                }
            }
        }
        
        return result
    }
    
    func sha256(_ input: String) -> String {
        let inputData = Data(input.utf8)
        let hashed = SHA256.hash(data: inputData)
        return hashed.map { String(format: "%02x", $0) }.joined()
    }
    // After successful Firebase sign-in, call this function:

    func checkUserProfile(uid: String) {
        let db = Firestore.firestore()
        let docRef = db.collection("users").document(uid)
        docRef.getDocument { document, error in
            if let document = document, document.exists {
                let data = document.data()
                let hasUsername = data?["username"] as? String != nil
                let hasDOB = data?["dateOfBirth"] != nil
                if hasUsername && hasDOB {
                    // User profile exists, navigate directly to MainView
                    userUID = uid
                    isLoggedIn = true
                    showProfileSetup = false
                } else {
                    // Missing profile data, show profile setup
                    userUID = uid
                    showProfileSetup = true
                    isLoggedIn = false
                }
            } else {
                // No document, treat as new user, show profile setup
                userUID = uid
                showProfileSetup = true
                isLoggedIn = false
            }
        }
    }

}
