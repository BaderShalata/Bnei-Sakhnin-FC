import SwiftUI

struct Home: View {
    @State private var showMoreMenu = false

    var body: some View {
        ZStack {
            // Your home content
            Text("Hello, Home!")

            // Show the menu overlay
            if showMoreMenu {
                MoreMenuView(showMenu: $showMoreMenu)
            }
        }
        .toolbar {
            ToolbarItem(placement: .navigationBarTrailing) {
                Button(action: {
                    showMoreMenu = true
                }) {
                    Image(systemName: "plus")
                }
            }
        }
    }

}

struct Home_Previews: PreviewProvider {
    static var previews: some View {
        Home()
    }
}
