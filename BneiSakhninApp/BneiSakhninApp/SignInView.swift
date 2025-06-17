//import GoogleSignIn
import SwiftUI
import FirebaseAuth
import FirebaseCore
import AuthenticationServices

struct SignInView: View {
    @State private var email = ""
    @State private var password = ""
    @State private var isLoggedIn = false

    var body: some View {
        NavigationStack {
            VStack {
                Image("Sakhnin")
                    .resizable()
                    .aspectRatio(contentMode: .fit)
                    .frame(width: 200, height: 200)
                    .clipped()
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

                Button(action: {
                    loginWithEmail()
                }) {
                    HStack(spacing: 24) {
                        Text("Sign In")
                        Image(systemName: "arrow.right")
                    }
                    .frame(width: UIScreen.main.bounds.width - 32, height: 48)
                    .foregroundColor(.white)
                    .fontWeight(.bold)
                    .background(Color("RedSakh"))
                    .cornerRadius(10)
                    .padding(.top, 25)
                }

                HStack(spacing: 2) {
                    Text("Forgot password?")
                        .foregroundColor(Color("RedSakh"))
                }

                // 🔵 Google Sign-In
                Button(action: {
//                    signInWithGoogle()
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

                // ⚫️ Apple Sign-In
                SignInWithAppleButton(.signIn, onRequest: { request in
                    request.requestedScopes = [.fullName, .email]
                }, onCompletion: { result in
                    handleAppleSignIn(result: result)
                })
                .frame(height: 50)
                .cornerRadius(10)
                .padding(.top, 10)

                Spacer()

                HStack(spacing: 2) {
                    Text("Don't have an account?")
                        .foregroundColor(Color(.black))
                        .padding(1)
                    NavigationLink {
                        SignUpView()
                            .navigationBarBackButtonHidden(true)
                    } label: {
                        Text("Sign Up!")
                            .fontWeight(.bold)
                            .foregroundColor(Color("RedSakh"))
                    }
                }

                // 🔁 Navigate after login
                NavigationLink(destination: MainView1().navigationBarBackButtonHidden(true), isActive: $isLoggedIn) {
                    EmptyView()
                }
            }
            .padding()
        }
    }

    // 🔐 Email/Password login
    func loginWithEmail() {
        Auth.auth().signIn(withEmail: email, password: password) { authResult, error in
            if let error = error {
                print("Email login failed: \(error.localizedDescription)")
                return
            }
            isLoggedIn = true
        }
    }

//     🌐 Google Sign-In
//    func signInWithGoogle() {
//        guard let clientID = FirebaseApp.app()?.options.clientID else { return }
//
//        let config = GIDConfiguration(clientID: clientID)
//
//        guard let windowScene = UIApplication.shared.connectedScenes.first as? UIWindowScene,
//              let rootVC = windowScene.windows.first?.rootViewController else {
//            return
//        }
//
//        GIDSignIn.sharedInstance.signIn(with: config, presenting: rootVC) { user, error in
//            if let error = error {
//                print("Google sign-in error: \(error.localizedDescription)")
//                return
//            }
//
//            guard let authentication = user?.authentication,
//                  let idToken = authentication.idToken else { return }
//
//            let credential = GoogleAuthProvider.credential(withIDToken: idToken,
//                                                           accessToken: authentication.accessToken)
//
//            Auth.auth().signIn(with: credential) { result, error in
//                if let error = error {
//                    print("Firebase Google login failed: \(error.localizedDescription)")
//                    return
//                }
//                isLoggedIn = true
//            }
//        }
//    }

    // 🍎 Apple Sign-In
    func handleAppleSignIn(result: Result<ASAuthorization, Error>) {
        switch result {
        case .success(let authResults):
            if let appleIDCredential = authResults.credential as? ASAuthorizationAppleIDCredential,
               let identityToken = appleIDCredential.identityToken,
               let tokenString = String(data: identityToken, encoding: .utf8) {

                let credential = OAuthProvider.credential(withProviderID: "apple.com",
                                                          idToken: tokenString,
                                                          rawNonce: nil)

                Auth.auth().signIn(with: credential) { authResult, error in
                    if let error = error {
                        print("Apple sign-in failed: \(error.localizedDescription)")
                        return
                    }
                    isLoggedIn = true
                }
            }
        case .failure(let error):
            print("Apple Sign-In Failed: \(error.localizedDescription)")
        }
    }
}

struct ContentView_Previews: PreviewProvider {
    static var previews: some View {
        SignInView()
    }
}
