import SwiftUI

struct FixtureRow: View {
    let fixture: Fixture
    
    // MARK: - Detect Bnei Sakhnin
    func isBneiSakhnin(_ name: String) -> Bool {
        let lower = name.lowercased()
        return lower.contains("sakhnin") || lower.contains("beni") || lower.contains("bnei")
    }
    
    // MARK: - Parsed Date & Time
    private var matchDate: Date? {
        ISO8601DateFormatter().date(from: fixture.fixture.date)
    }
    
    private var fixtureDate: String {
        guard let date = matchDate else { return "-" }
        let formatter = DateFormatter()
        formatter.dateFormat = "EEE, dd MMM"
        return formatter.string(from: date)
    }
    
    private var fixtureTime: String {
        guard let date = matchDate else { return "-" }
        let formatter = DateFormatter()
        formatter.dateFormat = "HH:mm"
        return formatter.string(from: date)
    }

    var body: some View {
        VStack(spacing: 6) {
            // MARK: - CARD CONTENT
            HStack(spacing: 16) {

                // Home Team
                teamColumn(
                    name: fixture.teams.home.name,
                    logo: fixture.teams.home.logo
                )
                .frame(width: 110)

                // Score or "vs"
                VStack(spacing: 4) {
                    if let goals = fixture.goals,
                       fixture.fixture.status.short != "NS" {
                        Text("\(goals.home ?? 0) : \(goals.away ?? 0)")
                            .font(.system(size: 22, weight: .bold))
                            .foregroundColor(.white)
                    } else {
                        Text("vs")
                            .font(.system(size: 18))
                            .foregroundColor(.white)
                    }
                    
                    // Date & Time under score
                    Text("\(fixtureDate) • \(fixtureTime)")
                        .font(.caption2)
                        .foregroundColor(.white)
                }
                .frame(width: 70)
                .multilineTextAlignment(.center)

                // Away Team
                teamColumn(
                    name: fixture.teams.away.name,
                    logo: fixture.teams.away.logo
                )
                .frame(width: 110)
            }
            .padding()
            .frame(maxWidth: .infinity)
            .background(Color("RedSakh")) // entire card RedSakh
            .cornerRadius(16)
            .shadow(color: Color.black.opacity(0.08), radius: 4, x: 0, y: 2)
        }
        .padding(.vertical, 4)
    }

    // MARK: - Team Column
    @ViewBuilder
    func teamColumn(name: String, logo: String?) -> some View {
        VStack(spacing: 6) {

            // Logo (RedSakh placeholder for missing logos)
            if let urlStr = logo, let url = URL(string: urlStr) {
                AsyncImage(url: url) { image in
                    image
                        .resizable()
                        .scaledToFit()
                } placeholder: {
                    Color("RedSakh") // missing logo RedSakh
                }
                .frame(width: 45, height: 45)
            } else {
                Color("RedSakh") // missing logo RedSakh
                    .frame(width: 45, height: 45)
            }

            // Team name bubble
            Text(name)
                .font(.caption)
                .fontWeight(.medium)
                .padding(.horizontal, 10)
                .padding(.vertical, 4)
                .frame(maxWidth: .infinity)
                .background(Color.white) // name background white for readability
                .foregroundColor(.primary)
                .cornerRadius(12)
                .lineLimit(1)
                .minimumScaleFactor(0.5)
        }
    }
}
