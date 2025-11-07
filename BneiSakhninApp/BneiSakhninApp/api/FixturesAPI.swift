import Foundation

// MARK: - Data Models

struct FixtureResponse: Codable {
let response: [Fixture]
}

struct Fixture: Codable, Identifiable {
let id = UUID()
let fixture: FixtureDetails
let teams: Teams
let goals: Goals?
}

struct FixtureDetails: Codable {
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
let logo: String? // logo URL
let winner: Bool? // optional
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
    
    private let fixturesKey = "cachedFixtures"
    private let lastFetchKey = "lastFetchDate"

    init() {
        loadCachedFixtures()
    }
    
    func fetchFixtures() async {
        // Check if we already fetched today
        if let lastFetch = UserDefaults.standard.object(forKey: lastFetchKey) as? Date,
           Calendar.current.isDateInToday(lastFetch) {
            print("Using cached fixtures")
            loadCachedFixtures()
            return
        }
        
        let urlString = "https://v3.football.api-sports.io/fixtures?league=383&season=2025&team=4481"
        guard let url = URL(string: urlString) else { return }

        var request = URLRequest(url: url)
        request.setValue("7ed365ad8377071333d5d6a9302e2e44", forHTTPHeaderField: "x-apisports-key")
        request.setValue("v3.football.api-sports.io", forHTTPHeaderField: "x-rapidapi-host")

        do {
            let (data, _) = try await URLSession.shared.data(for: request)
            let decoder = JSONDecoder()
            decoder.keyDecodingStrategy = .convertFromSnakeCase
            let decoded = try decoder.decode(FixtureResponse.self, from: data)
            
            // Update published properties
            fixtures = decoded.response
            updateNextFixture()
            
            // Cache JSON data and fetch date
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
    }
}
