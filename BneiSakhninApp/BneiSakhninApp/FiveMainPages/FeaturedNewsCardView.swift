import SwiftUI

struct FeaturedNewsCardView: View {
    let item: AdminItem

    var body: some View {
        ZStack(alignment: .bottomLeading) {

            // IMAGE BACKGROUND
            AsyncImage(url: URL(string: item.imageURL ?? "")) { img in
                img.resizable()
                    .scaledToFill()
                    .frame(maxWidth: .infinity)
                    .frame(height: 300)
                    .clipped()
            } placeholder: {
                RoundedRectangle(cornerRadius: 20)
                    .fill(Color.gray.opacity(0.25))
                    .frame(height: 300)
                    .overlay(ProgressView())
            }

            // DARK GRADIENT FOR READABILITY
            LinearGradient(
                colors: [.clear, .black.opacity(0.7)],
                startPoint: .center,
                endPoint: .bottom
            )
            .frame(height: 180)

            // TEXT OVERLAY
            VStack(alignment: .leading, spacing: 6) {

                // CATEGORY TAG
                Text("LATEST")
                    .font(.caption2.bold())
                    .padding(.horizontal, 10)
                    .padding(.vertical, 4)
                    .background(Color.white.opacity(0.15))
                    .clipShape(Capsule())
                    .foregroundColor(.white)

                Text(item.title)
                    .font(.title2.bold())
                    .foregroundColor(.white)
                    .shadow(radius: 4)

                Text(item.description)
                    .font(.subheadline)
                    .foregroundColor(.white.opacity(0.85))
                    .lineLimit(2)
            }
            .padding()
        }
        .cornerRadius(20)
        .shadow(color: .black.opacity(0.25), radius: 12, y: 6)
        .padding(.horizontal)
        .scaleEffectOnPress()  // 🔥 custom animation
    }
}

extension View {
    func scaleEffectOnPress() -> some View {
        self.buttonStyle(PressAnimationStyle())
    }
}

struct PressAnimationStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .scaleEffect(configuration.isPressed ? 0.96 : 1.0)
            .animation(.spring(response: 0.2, dampingFraction: 0.5), value: configuration.isPressed)
    }
}

