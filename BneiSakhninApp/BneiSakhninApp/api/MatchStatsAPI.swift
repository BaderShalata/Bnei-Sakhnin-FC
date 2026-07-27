// MatchStatsAPI.swift
import Foundation

struct StatsResponse: Codable {
    let response: [TeamStatistics]
}

struct TeamStatistics: Codable {
    let team: StatTeam
    let statistics: [StatItem]
}

struct StatTeam: Codable {
    let id: Int
    let name: String
    let logo: String?
}

// The API sometimes returns Int or "45%" or null. Normalize to String.
struct StatItem: Codable, Identifiable {
    var id: String { type }
    let type: String
    let value: String?

    private enum CodingKeys: String, CodingKey { case type, value }

    init(type: String, value: String?) {
        self.type = type
        self.value = value
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        type = try c.decode(String.self, forKey: .type)

        // Try string first, then int, else nil
        if let s = try? c.decode(String.self, forKey: .value) {
            value = s
        } else if let i = try? c.decode(Int.self, forKey: .value) {
            value = String(i)
        } else {
            value = nil
        }
    }
}

@MainActor
final class MatchStatsViewModel: ObservableObject {
    @Published var isLoading = false
    @Published var error: String?
    /// Merged stats: [type : (home, away)]
    @Published var mergedStats: [(type: String, home: String?, away: String?)] = []

    /// Also useful for header
    @Published var homeTeamName: String = ""
    @Published var awayTeamName: String = ""
    @Published var homeLogo: String?
    @Published var awayLogo: String?

    func fetchStats(fixtureId: Int, apiKey: String? = AppSecrets.footballAPIKey) async {
        isLoading = true
        error = nil
        mergedStats = []

        guard let apiKey else {
            self.error = "Match statistics are unavailable: FOOTBALL_API_KEY is not configured"
            self.isLoading = false
            return
        }

        guard let url = URL(string: "https://v3.football.api-sports.io/fixtures/statistics?fixture=\(fixtureId)") else {
            self.error = "Invalid URL"
            self.isLoading = false
            return
        }

        var req = URLRequest(url: url)
        req.setValue(apiKey, forHTTPHeaderField: "x-apisports-key")
        req.setValue(AppSecrets.footballAPIHost, forHTTPHeaderField: "x-rapidapi-host")

        do {
            let (data, _) = try await URLSession.shared.data(for: req)
            let decoder = JSONDecoder()
            decoder.keyDecodingStrategy = .convertFromSnakeCase
            let decoded = try decoder.decode(StatsResponse.self, from: data)

            // Expect two entries: home + away
            guard decoded.response.count >= 2 else {
                self.error = "No statistics available."
                self.isLoading = false
                return
            }

            let home = decoded.response[0]
            let away = decoded.response[1]

            self.homeTeamName = home.team.name
            self.awayTeamName = away.team.name
            self.homeLogo = home.team.logo
            self.awayLogo = away.team.logo

            // Build dictionaries keyed by stat type
            let homeDict = Dictionary(uniqueKeysWithValues: home.statistics.map { ($0.type, $0.value) })
            let awayDict = Dictionary(uniqueKeysWithValues: away.statistics.map { ($0.type, $0.value) })

            // Union of all stat keys, sorted nicely
            let allKeys = Array(Set(homeDict.keys).union(awayDict.keys)).sorted()

            self.mergedStats = allKeys.map { key in
                (type: key, home: homeDict[key] ?? nil, away: awayDict[key] ?? nil)
            }
        } catch {
            self.error = "Failed to load stats: \(error.localizedDescription)"
        }

        isLoading = false
    }
}
