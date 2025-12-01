import SwiftUI

struct Fixtures: View {
    @StateObject private var viewModel = FixturesViewModel()
    @State private var showStandings = false

    var body: some View {
        VStack(spacing: 0) {

            // Toggle Fixtures / Standings (fixed at top)
            Picker("Select View", selection: $showStandings) {
                Text("Fixtures").tag(false)
                Text("Standings").tag(true)
            }
            .pickerStyle(.segmented)
            .padding()
            .background(Color(.systemBackground))
            .zIndex(1)

            // Content container with fixed size
            ZStack {
                // Standings view
                StandingsView()
                    .opacity(showStandings ? 1 : 0)
                    .animation(.easeInOut(duration: 0.3), value: showStandings)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)

                // Fixtures view
                ScrollView {
                    VStack(spacing: 12) {
                        ForEach(viewModel.previousFixtures) { fixture in
                            FixtureRow(fixture: fixture)
                                .background(Color(.systemGray5))
                                .cornerRadius(6)
                        }

                        if let lastMatch = viewModel.lastMatch {
                            FixtureRow(fixture: lastMatch)
                                .background(Color(.systemGray4))
                                .cornerRadius(6)
                        }

                        ForEach(viewModel.upcomingFixtures) { fixture in
                            FixtureRow(fixture: fixture)
                                .background(Color(.systemGray6))
                                .cornerRadius(6)
                        }
                    }
                    .padding()
                }
                .opacity(showStandings ? 0 : 1)
                .animation(.easeInOut(duration: 0.3), value: showStandings)
                .frame(maxWidth: .infinity, maxHeight: .infinity)
            }
        }
        .edgesIgnoringSafeArea(.bottom)
        .onAppear {
            Task {
                await viewModel.fetchFixtures()
                viewModel.splitFixtures()
            }
        }
    }
}
