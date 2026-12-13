import SwiftUI

struct BagItemRow: View {
    var item: BagItem
    var onIncrease: () -> Void
    var onDecrease: () -> Void

    var body: some View {
        HStack {
            // IMAGE (disabled tap interaction)
            AsyncImage(url: URL(string: item.imageURL)) { img in
                img.resizable().scaledToFill()
            } placeholder: {
                Color.gray
            }
            .frame(width: 70, height: 70)
            .cornerRadius(8)
            .allowsHitTesting(false)    // ⭐ Prevents the image from catching taps


            VStack(alignment: .leading) {
                Text(item.title)
                    .font(.headline)
                Text("Size: \(item.size)")
                    .foregroundColor(.gray)
                Text("₪\(item.price, specifier: "%.2f")")
                    .foregroundColor(.red)
            }

            Spacer()

            // Quantity controls
            HStack(spacing: 10) {

                Button(action: onDecrease) {
                    Image(systemName: "minus.circle")
                        .font(.title2)
                }
                .buttonStyle(.plain)  // ⭐ Prevents expanding tap area

                Text("\(item.quantity)")
                    .font(.headline)
                    .frame(width: 30)

                Button(action: onIncrease) {
                    Image(systemName: "plus.circle")
                        .font(.title2)
                }
                .buttonStyle(.plain)  // ⭐ Keeps button tap area normal
            }
            .contentShape(Rectangle()) // ⭐ Prevents whole HStack from becoming tappable
        }
        .padding(.vertical, 4)
    }
}
