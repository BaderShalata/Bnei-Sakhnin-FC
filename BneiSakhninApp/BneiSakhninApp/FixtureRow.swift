import SwiftUI
struct FixtureRow: View {
let fixture: Fixture

var body: some View {
HStack(spacing: 16) {

// Home Team
VStack {
if let urlStr = fixture.teams.home.logo,
let url = URL(string: urlStr) {
AsyncImage(url: url) { image in
image.resizable().scaledToFit()
} placeholder: {
Color.gray.opacity(0.3)
}
.frame(width: 40, height: 40)
}
Text(fixture.teams.home.name)
.font(.subheadline)
.foregroundColor(fixture.teams.home.winner == true ? .green : .primary)
}

Spacer()

// Score or vs
if let goals = fixture.goals,
fixture.fixture.status.short != "NS" {
Text("\(goals.home ?? 0) : \(goals.away ?? 0)")
.font(.headline)
} else {
Text("vs")
.font(.subheadline)
.foregroundColor(.secondary)
}

Spacer()

// Away Team
VStack {
if let urlStr = fixture.teams.away.logo,
let url = URL(string: urlStr) {
AsyncImage(url: url) { image in
image.resizable().scaledToFit()
} placeholder: {
Color.gray.opacity(0.3)
}
.frame(width: 40, height: 40)
}
Text(fixture.teams.away.name)
.font(.subheadline)
.foregroundColor(fixture.teams.away.winner == true ? .green : .primary)
}
}
.padding()
.background(Color(.systemGray6))
.cornerRadius(10)
.shadow(color: Color.black.opacity(0.05), radius: 2, x: 0, y: 2)
}
}



