import SwiftUI

struct Fixtures: View {
    @StateObject private var viewModel = FixturesViewModel()
    @State private var showStandings = false

    private let isoFormatter = ISO8601DateFormatter()

    var body: some View {
        NavigationStack {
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
                    // Standings
                    StandingsView()
                        .opacity(showStandings ? 1 : 0)
                        .animation(.easeInOut(duration: 0.3), value: showStandings)
                        .frame(maxWidth: .infinity, maxHeight: .infinity)

                    // Fixtures list
                    ScrollViewReader { proxy in
                        ScrollView {
                            VStack(spacing: 12) {

                                // Countdown + next match (from first version)
                                if let nextMatch = viewModel.nextFixture,
                                   let matchDate = isoFormatter.date(from: nextMatch.fixture.date) {
                                    VStack(spacing: 4) {
                                        CountdownView(targetDate: matchDate)
                                        Text("\(nextMatch.teams.home.name) vs \(nextMatch.teams.away.name)")
                                            .font(.headline)
                                    }
                                    .padding(.bottom, 8)
                                }

                                // Previous fixtures
                                ForEach(viewModel.previousFixtures) { fixture in
                                    NavigationLink {
                                        MatchDetailView(fixture: fixture)
                                    } label: {
                                        FixtureRow(fixture: fixture)
                                    }
                                    .buttonStyle(.plain)
                                    .id(fixture.id)
                                }

                                // Last match (center one)
                                if let lastMatch = viewModel.lastMatch {
                                    NavigationLink {
                                        MatchDetailView(fixture: lastMatch)
                                    } label: {
                                        FixtureRow(fixture: lastMatch)
                                    }
                                    .buttonStyle(.plain)
                                    .id(lastMatch.id)
                                }

                                // Upcoming fixtures
                                ForEach(viewModel.upcomingFixtures) { fixture in
                                    NavigationLink {
                                        MatchDetailView(fixture: fixture)
                                    } label: {
                                        FixtureRow(fixture: fixture)
                                    }
                                    .buttonStyle(.plain)
                                    .id(fixture.id)
                                }
                            }
                            .padding()
                        }
                        .opacity(showStandings ? 0 : 1)
                        .animation(.easeInOut(duration: 0.3), value: showStandings)
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                        .task {
                            await viewModel.fetchFixtures()
                            viewModel.splitFixtures()

                            // Scroll to first upcoming after data is ready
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
            .navigationTitle("Fixtures")
            .edgesIgnoringSafeArea(.bottom)
        }
    }
}
