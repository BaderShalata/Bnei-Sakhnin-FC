import SwiftUI

struct FixtureRow: View {
    let fixture: Fixture

    var body: some View {
        HStack(spacing: 16) {

            // Home Team
            VStack(spacing: 4) {
                if let urlStr = fixture.teams.home.logo,
                   let url = URL(string: urlStr) {
                    AsyncImage(url: url) { image in
                        image
                            .resizable()
                            .scaledToFit()
                    } placeholder: {
                        Color.gray.opacity(0.3)
                    }
                    .frame(width: 40, height: 40)
                } else {
                    Color.gray.opacity(0.3)
                        .frame(width: 40, height: 40)
                }

                Text(fixture.teams.home.name)
                    .font(.footnote) // slightly bigger
                    .lineLimit(1)
                    .minimumScaleFactor(0.5)
                    .foregroundColor(fixture.teams.home.winner == true ? .green : .primary)
            }
            .frame(width: 90) // slightly wider to fit bigger text

            Spacer()

            // Score or "vs"
            if let goals = fixture.goals,
               fixture.fixture.status.short != "NS" {
                Text("\(goals.home ?? 0) : \(goals.away ?? 0)")
                    .font(.headline)
                    .frame(minWidth: 50)
            } else {
                Text("vs")
                    .font(.subheadline)
                    .foregroundColor(.secondary)
                    .frame(minWidth: 50)
            }

            Spacer()

            // Away Team
            VStack(spacing: 4) {
                if let urlStr = fixture.teams.away.logo,
                   let url = URL(string: urlStr) {
                    AsyncImage(url: url) { image in
                        image
                            .resizable()
                            .scaledToFit()
                    } placeholder: {
                        Color.gray.opacity(0.3)
                    }
                    .frame(width: 40, height: 40)
                } else {
                    Color.gray.opacity(0.3)
                        .frame(width: 40, height: 40)
                }

                Text(fixture.teams.away.name)
                    .font(.footnote) // slightly bigger
                    .lineLimit(1)
                    .minimumScaleFactor(0.5)
                    .foregroundColor(fixture.teams.away.winner == true ? .green : .primary)
            }
            .frame(width: 90) // match home team width
        }
        .padding()
        .frame(maxWidth: .infinity)
        .background(Color(.systemGray6))
        .cornerRadius(10)
        .shadow(color: Color.black.opacity(0.05), radius: 2, x: 0, y: 2)
    }
}
