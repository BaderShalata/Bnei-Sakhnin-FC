import Foundation

// MARK: - Data Models

// FixturesAPI.swift — only the models changed here

struct FixtureResponse: Codable {
    let response: [Fixture]
}

struct Fixture: Codable, Identifiable {
    // Use the API fixture id for SwiftUI Identifiable
    var id: Int { fixture.id }
    let fixture: FixtureDetails
    let teams: Teams
    let goals: Goals?
}

struct FixtureDetails: Codable {
    let id: Int
    let date: String
    let status: Status
}

struct Status: Codable {
    let long: String
    let short: String
    let elapsed: Int?
}

struct Teams: Codable {
    let home: Team
    let away: Team
}

struct Team: Codable {
    let name: String
    let logo: String?
    let winner: Bool?
}

struct Goals: Codable {
    let home: Int?
    let away: Int?
}

// MARK: - ViewModel

@MainActor
class FixturesViewModel: ObservableObject {
    @Published var fixtures: [Fixture] = []
    @Published var nextFixture: Fixture?

    // NEW
    @Published var lastMatch: Fixture?
    @Published var upcomingFixtures: [Fixture] = []
    @Published var previousFixtures: [Fixture] = []

    private let fixturesKey = "cachedFixtures"
    private let lastFetchKey = "lastFetchDate"

    init() {
        loadCachedFixtures()
    }
    func fetchFixtures() async {
        let urlString = "https://v3.football.api-sports.io/fixtures?league=383&season=2025&team=4481"
        guard let url = URL(string: urlString) else { return }

        guard let apiKey = AppSecrets.footballAPIKey else {
            print("Fixtures unavailable: FOOTBALL_API_KEY is not configured")
            return
        }

        var request = URLRequest(url: url)
        request.setValue(apiKey, forHTTPHeaderField: "x-apisports-key")
        request.setValue(AppSecrets.footballAPIHost, forHTTPHeaderField: "x-rapidapi-host")

        do {
            let (data, _) = try await URLSession.shared.data(for: request)
            let decoder = JSONDecoder()
            decoder.keyDecodingStrategy = .convertFromSnakeCase
            let decoded = try decoder.decode(FixtureResponse.self, from: data)

            fixtures = decoded.response
            splitFixtures()
            updateNextFixture()

            UserDefaults.standard.set(data, forKey: fixturesKey)
            UserDefaults.standard.set(Date(), forKey: lastFetchKey)
        } catch {
            print("Error fetching fixtures:", error)
        }
    }

    private func loadCachedFixtures() {
        guard let data = UserDefaults.standard.data(forKey: fixturesKey) else { return }
        do {
            let decoder = JSONDecoder()
            decoder.keyDecodingStrategy = .convertFromSnakeCase
            let decoded = try decoder.decode(FixtureResponse.self, from: data)
            fixtures = decoded.response
            splitFixtures()
            updateNextFixture()
        } catch {
            print("Error loading cached fixtures:", error)
        }
    }

    func updateNextFixture() {
        let upcoming = fixtures.filter { fixture in
            if let matchDate = ISO8601DateFormatter().date(from: fixture.fixture.date) {
                return matchDate > Date()
            }
            return false
        }

        nextFixture = upcoming.sorted { f1, f2 in
            let d1 = ISO8601DateFormatter().date(from: f1.fixture.date)!
            let d2 = ISO8601DateFormatter().date(from: f2.fixture.date)!
            return d1 < d2
        }.first

        // ⬇️ Dynamic dual reminders: D-1 (chill) and H-2 (hype) ⬇️
        if let next = nextFixture,
           let matchDate = ISO8601DateFormatter().date(from: next.fixture.date) {

            // If your model doesn't have fixture.id, use: let fixtureId = next.fixture.date
            let fixtureId = "\(next.fixture.id)" // adjust if needed

            // ——— Pools ———
            let dayBeforePool: [(String, String)] = [
                ("🌅 The calm before the storm...",
                 "⚽️ \(next.teams.home.name) 🆚 \(next.teams.away.name)\nOne day to go — charge your voice, Sakhnin family! ❤️🖤"),
                ("🗓️ 24 hours left",
                 "🏟️ \(next.teams.home.name) vs \(next.teams.away.name)\nGet your scarf ready — tomorrow we roar! 🥁"),
                ("🧭 Countdown continues",
                 "⚽️ Kickoff tomorrow: \(next.teams.home.name) vs \(next.teams.away.name)\nStay sharp, stay loud. ❤️🖤")
            ]

            let twoHoursPool: [(String, String)] = [
                ("🔥 It’s almost time!",
                 "⚡️ \(next.teams.home.name) ⚔️ \(next.teams.away.name)\nTwo hours to kickoff — let’s shake the stands! 🥁❤️🖤"),
                ("📣 Final call, fans!",
                 "🔥 \(next.teams.home.name) vs \(next.teams.away.name)\nBring the noise — Yalla Sakhnin! ⚽️"),
                ("🚀 Matchday HYPE",
                 "🥁 Drums are rolling! \(next.teams.home.name) 🆚 \(next.teams.away.name)\nSee you at kickoff! ❤️🖤")
            ]

            let d1 = max(Date().addingTimeInterval(5), matchDate.addingTimeInterval(-24*3600))
            let h2 = max(Date().addingTimeInterval(5), matchDate.addingTimeInterval(-2*3600))

            // Pick random vibes
            let (d1Title, d1Body) = dayBeforePool.randomElement()!
            let (h2Title, h2Body) = twoHoursPool.randomElement()!

            // Schedule both
            NotificationManager.shared.scheduleMatchReminder(
                fixtureId: fixtureId, phase: "D1", at: d1, title: d1Title, body: d1Body
            )
            NotificationManager.shared.scheduleMatchReminder(
                fixtureId: fixtureId, phase: "H2", at: h2, title: h2Title, body: h2Body
            )
        }

    }
    // NEW: split fixtures into last, upcoming, previous
    func splitFixtures() {
        let formatter = ISO8601DateFormatter()
        let now = Date()

        // Sort by date ascending
        let sorted = fixtures.sorted {
            guard let date1 = formatter.date(from: $0.fixture.date),
                  let date2 = formatter.date(from: $1.fixture.date) else { return false }
            return date1 < date2
        }

        // Last played match: latest fixture before now
        lastMatch = sorted.last { fixture in
            if let date = formatter.date(from: fixture.fixture.date) {
                return date <= now
            }
            return false
        }

        // Upcoming matches: after now
        upcomingFixtures = sorted.filter {
            if let date = formatter.date(from: $0.fixture.date) {
                return date > now
            }
            return false
        }

        // Previous matches: all fixtures before lastMatch
        if let last = lastMatch,
           let lastDate = formatter.date(from: last.fixture.date) {
            previousFixtures = sorted.filter {
                if let date = formatter.date(from: $0.fixture.date) {
                    return date < lastDate
                }
                return false
            }
        }
    }
}
