import SwiftUI
import Firebase
import FirebaseAuth
import GoogleSignIn
import GoogleSignInSwift
import AuthenticationServices
import CryptoKit

struct SignInView: View {
    @State private var email = ""
    @State private var password = ""
    @State private var isLoggedIn = false
    @State private var currentNonce: String?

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

                // Email/Password Sign In (example only)
                Button {
                    Auth.auth().signIn(withEmail: email, password: password) { result, error in
                        if let error = error {
                            print("Email sign-in failed: \(error.localizedDescription)")
                        } else {
                            isLoggedIn = true
                        }
                    }
                } label: {
                    HStack(spacing: 24) {
                        Text("Sign In")
                        Image(systemName: "arrow.right")
                    }
                    .frame(width: UIScreen.main.bounds.width - 32, height: 48)
                    .foregroundColor(.white)
                    .background(Color("RedSakh"))
                    .cornerRadius(10)
                    .padding(.top, 25)
                }

                // Google Sign-In Button
                Button(action: {
                    signInWithGoogle()
                }) {
                    HStack {
                        Image(systemName: "globe")
                        Text("Sign in with Google")
                            .fontWeight(.semibold)
                    }
                    .frame(maxWidth: .infinity)
                    .padding()
                    .background(Color.red.opacity(0.8))
                    .foregroundColor(.white)
                    .cornerRadius(10)
                }
                .padding(.top, 20)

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
                        } else {
                            print("Apple Sign In Failed: invalid credentials or nonce")
                        }
                    case .failure(let error):
                        print("Apple Sign In Failed: \(error.localizedDescription)")
                    }
                }
                .signInWithAppleButtonStyle(.black)
                .frame(height: 50)

                Spacer()

                HStack {
                    Text("Don't have an account?")
                    NavigationLink("Sign Up!") {
                        SignUpView()
                    }
                    .fontWeight(.bold)
                    .foregroundColor(Color("RedSakh"))
                }
            }
            .padding()
        }
    }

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
                } else {
                    isLoggedIn = true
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

            // Success
            print("Signed in with Apple: \(authResult?.user.uid ?? "no uid")")
        }
    }


    // Nonce generators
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
}
