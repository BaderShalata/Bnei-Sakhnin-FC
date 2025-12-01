import SwiftUI

struct Fixtures: View {
    @StateObject private var viewModel = FixturesViewModel()
    @State private var showStandings = false

    var body: some View {
        VStack(spacing: 0) {

            // Toggle Fixtures / Standings
            Picker("Select View", selection: $showStandings) {
                Text("Fixtures").tag(false)
                Text("Standings").tag(true)
            }
            .pickerStyle(.segmented)
            .padding()
            .background(Color(.systemBackground))
            .zIndex(1)

            // Content container
            ZStack {
                StandingsView()
                    .opacity(showStandings ? 1 : 0)
                    .animation(.easeInOut(duration: 0.3), value: showStandings)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)

                ScrollViewReader { proxy in
                    ScrollView {
                        VStack(spacing: 12) {
                            ForEach(viewModel.previousFixtures) { fixture in
                                FixtureRow(fixture: fixture)
                                    .id(fixture.id)
                            }

                            if let lastMatch = viewModel.lastMatch {
                                FixtureRow(fixture: lastMatch)
                                    .id(lastMatch.id)
                            }

                            ForEach(viewModel.upcomingFixtures) { fixture in
                                FixtureRow(fixture: fixture)
                                    .id(fixture.id)
                            }
                        }
                        .padding()
                    }
                    .opacity(showStandings ? 0 : 1)
                    .animation(.easeInOut(duration: 0.3), value: showStandings)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)

                    .task { // Use .task to fetch data asynchronously
                        await viewModel.fetchFixtures()
                        viewModel.splitFixtures()

                        // Scroll after a tiny delay to ensure IDs exist
                        if let firstUpcoming = viewModel.upcomingFixtures.first {
                            DispatchQueue.main.async {
                                withAnimation {
                                    proxy.scrollTo(firstUpcoming.id, anchor: .top)
                                }
                            }
                        }
                    }
                }
            }
        }
        .edgesIgnoringSafeArea(.bottom)
    }
}
