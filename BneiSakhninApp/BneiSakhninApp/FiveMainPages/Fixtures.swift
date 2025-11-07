import SwiftUI

struct Fixtures: View {
    @StateObject private var viewModel = FixturesViewModel()

    var body: some View {
        ScrollView {
            LazyVStack(spacing: 12) {
                if let nextMatch = viewModel.nextFixture,
                   let matchDate = ISO8601DateFormatter().date(from: nextMatch.fixture.date) {
                    CountdownView(targetDate: matchDate)
                    Text("\(nextMatch.teams.home.name) vs \(nextMatch.teams.away.name)")
                }

                ForEach(viewModel.fixtures) { fixture in
                    FixtureRow(fixture: fixture)
                }
            }
            .padding()
        }
        .task {
            await viewModel.fetchFixtures()
        }
    }
}
