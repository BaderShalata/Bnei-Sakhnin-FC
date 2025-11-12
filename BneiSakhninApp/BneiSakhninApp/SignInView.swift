import SwiftUI
import Firebase
import FirebaseAuth
import GoogleSignIn
import GoogleSignInSwift
#if !DEVICE_BUILD
import AuthenticationServices
#endif
import CryptoKit
import Inject
import FacebookCore
import FacebookLogin

struct SignInView: View {
    @ObserveInjection var inject

    @State private var email = ""
    @State private var password = ""
    @State private var isLoggedIn = false
    @State private var isAdmin = false   // 👈 added admin mode flag
    @State private var currentNonce: String?

    @State private var needsProfileSetup = false
    @State private var userUID: String? = nil
    

    // Firebase listener handle
    @State private var authHandle: AuthStateDidChangeListenerHandle?

    // 👇 Define allowed admin emails
    let adminEmails = [
           "yazanbasher2012@gmail.com",
           "bnei.sakhnin.91@gmail.com"
       ]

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

                   // Facebook Sign-In
                   Button(action: { signInWithFacebook() }) {
                       HStack {
                           Image(systemName: "f.square")
                           Text("Continue with Facebook").fontWeight(.medium)
                       }
                       .padding()
                       .frame(maxWidth: .infinity)
                       .background(Color(.systemBlue))
                       .foregroundColor(.white)
                       .cornerRadius(8)
                   }
                   .padding(.top, 12)

                   // Google Sign-In
                   Button(action: { signInWithGoogle() }) {
                       HStack {
                           Image(systemName: "globe")
                           Text("Sign in with Google").fontWeight(.medium)
                       }
                       .padding()
                       .frame(maxWidth: .infinity)
                       .background(Color.red)
                       .foregroundColor(.white)
                       .cornerRadius(8)
                   }
                   .padding(.top, 20)

                   #if !DEVICE_BUILD
                   // Apple Sign-In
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
                   #endif

                   Spacer()

                   HStack {
                       Text("Don't have an account?")
                       NavigationLink("Sign Up!") { SignUpView() }
                           .fontWeight(.bold)
                           .foregroundColor(Color("RedSakh"))
                   }

                   // ⬇️ NEW: Navigation for first-time setup → ManageProfileView
                   NavigationLink(
                       destination: Group {
                           if let uid = userUID {
                               ManageProfileView(
                                   uid: uid,
                                   initialUsername: "",
                                   initialFirstName: "",
                                   initialLastName: "",
                                   initialGender: nil,
                                   initialPhone: nil,
                                   initialDOB: nil,
                                   isFirstTimeSetup: true    // 👈 added flag
                               ) { _, _, _, _, _, _ in
                                   needsProfileSetup = false
                                   isLoggedIn = true
                               }
                           } else {
                               EmptyView()
                           }
                       },
                       isActive: $needsProfileSetup
                   ) { EmptyView() }

                   // Normal main navigation
                   NavigationLink(
                       destination: MainView1(isAdmin: isAdmin).navigationBarBackButtonHidden(true),
                       isActive: $isLoggedIn
                   ) { EmptyView() }
               }
               .padding()
               .onAppear {
                   if authHandle == nil {
                       authHandle = Auth.auth().addStateDidChangeListener { _, user in
                           guard let user = user else { return }
                           self.userUID = user.uid
                           self.checkUserProfile(uid: user.uid)
                       }
                   }
               }
               .onDisappear {
                   if let h = authHandle {
                       Auth.auth().removeStateDidChangeListener(h)
                       authHandle = nil
                   }
               }
               .enableInjection()
           }
       }
    // MARK: - Admin Check
    private func checkIfAdmin(email: String?) {
        guard let email = email?.lowercased() else { return }
        let db = Firestore.firestore()
        db.collection("adminEmails").document(email).getDocument { doc, error in
            if let doc, doc.exists {
                isAdmin = true
            } else {
                isAdmin = false
            }
        }
    }


    // MARK: - Sign In Methods

    func signInWithFacebook() {
        guard
            let windowScene = UIApplication.shared.connectedScenes.first as? UIWindowScene,
            let rootVC = windowScene.windows.first?.rootViewController
        else { return }

        let manager = LoginManager()
        manager.logIn(permissions: ["public_profile", "email"], from: rootVC) { result, error in
            if let error = error {
                print("Facebook login error: \(error.localizedDescription)")
                return
            }
            if result?.isCancelled == true {
                print("Facebook login cancelled.")
                return
            }
            guard let tokenString = AccessToken.current?.tokenString else {
                print("Facebook access token not found.")
                return
            }

            let credential = FacebookAuthProvider.credential(withAccessToken: tokenString)
            Auth.auth().signIn(with: credential) { authResult, error in
                if let error = error {
                    print("Firebase Facebook login failed: \(error.localizedDescription)")
                    return
                }
                guard let user = authResult?.user else { return }
                checkIfAdmin(email: user.email)
                checkUserProfile(uid: user.uid)
            }
        }
    }

    func signInWithGoogle() {
        guard let clientID = FirebaseApp.app()?.options.clientID else { return }
        GIDSignIn.sharedInstance.configuration = GIDConfiguration(clientID: clientID)

        guard let windowScene = UIApplication.shared.connectedScenes.first as? UIWindowScene,
              let rootVC = windowScene.windows.first?.rootViewController else {
            print("No root VC")
            return
        }

        GIDSignIn.sharedInstance.signIn(withPresenting: rootVC) { result, error in
            if let error = error {
                print("Google sign-in error: \(error.localizedDescription)")
                return
            }

            guard let user = result?.user,
                  let idToken = user.idToken?.tokenString else {
                print("Missing Google idToken")
                return
            }

            let credential = GoogleAuthProvider.credential(
                withIDToken: idToken,
                accessToken: user.accessToken.tokenString
            )

            Auth.auth().signIn(with: credential) { authResult, error in
                if let error = error {
                    print("Firebase Google login failed: \(error.localizedDescription)")
                    return
                }
                guard let firebaseUser = authResult?.user else { return }
                checkIfAdmin(email: firebaseUser.email)
                checkUserProfile(uid: firebaseUser.uid)
            }
        }
    }

    #if !DEVICE_BUILD
    func handleAppleSignIn(credential: ASAuthorizationAppleIDCredential, nonce: String) {
        guard let tokenData = credential.identityToken,
              let idTokenString = String(data: tokenData, encoding: .utf8) else {
            print("Unable to fetch/serialize identity token")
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
                checkIfAdmin(email: user.email)
                userUID = user.uid
                needsProfileSetup = true
            }
        }
    }
    #endif

    // MARK: - Nonce helpers
    func randomNonceString(length: Int = 32) -> String {
        let charset = Array("0123456789ABCDEFGHIJKLMNOPQRSTUVXYZabcdefghijklmnopqrstuvwxyz-._")
        var result = ""
        var remaining = length
        while remaining > 0 {
            var random: UInt8 = 0
            let status = SecRandomCopyBytes(kSecRandomDefault, 1, &random)
            if status != errSecSuccess { fatalError("Unable to generate nonce") }
            if random < charset.count {
                result.append(charset[Int(random % UInt8(charset.count))])
                remaining -= 1
            }
        }
        return result
    }

    func sha256(_ input: String) -> String {
        let inputData = Data(input.utf8)
        return SHA256.hash(data: inputData).map { String(format: "%02x", $0) }.joined()
    }

    // MARK: - Profile check
    func checkUserProfile(uid: String) {
          let db = Firestore.firestore()
          db.collection("users").document(uid).getDocument { document, error in
              if let error = error {
                  print("Profile read error: \(error.localizedDescription)")
                  userUID = uid
                  needsProfileSetup = true   // first time
                  isLoggedIn = false
                  return
              }

              if let doc = document, doc.exists {
                  let data = doc.data()
                  let hasUsername = data?["username"] as? String != nil
                  let hasDOB = data?["dateOfBirth"] != nil
                  userUID = uid
                  if hasUsername && hasDOB {
                      isLoggedIn = true
                      needsProfileSetup = false
                  } else {
                      needsProfileSetup = true   // go to ManageProfileView
                      isLoggedIn = false
                  }
              } else {
                  userUID = uid
                  needsProfileSetup = true
                  isLoggedIn = false
              }
          }
      }
  }

