import Foundation

struct StandingsResponse: Codable {
    let response: [StandingsLeague]
}

struct StandingsLeague: Codable {
    let league: LeagueData
}

struct LeagueData: Codable {
    let id: Int
    let name: String
    let country: String
    let logo: String?
    let flag: String?
    let season: Int
    let standings: [[Standing]]
}

struct Standing: Codable, Identifiable {
    var id: Int { team.id }
    let rank: Int
    let team: TeamStanding
    let points: Int
    let goalsDiff: Int
    let all: Record
}

struct TeamStanding: Codable {
    let id: Int
    let name: String
    let logo: String
}

struct Record: Codable {
    let played: Int
    let goals: GoalsRecord
}

struct GoalsRecord: Codable {
    let forGoals: Int
    let against: Int
    enum CodingKeys: String, CodingKey {
        case forGoals = "for"
        case against
    }
}

// MARK: - ViewModel

@MainActor
class StandingsViewModel: ObservableObject {
    @Published var standings: [Standing] = []
    @Published var leagueName = ""
    @Published var leagueLogo = ""
    
    func fetchStandings() async {
        let urlString = "https://v3.football.api-sports.io/standings?league=383&season=2025"
        guard let url = URL(string: urlString) else { return }
        
        guard let apiKey = AppSecrets.footballAPIKey else {
            print("Standings unavailable: FOOTBALL_API_KEY is not configured")
            return
        }

        var request = URLRequest(url: url)
        request.setValue(apiKey, forHTTPHeaderField: "x-apisports-key")
        request.setValue(AppSecrets.footballAPIHost, forHTTPHeaderField: "x-rapidapi-host")

        do {
            let (data, _) = try await URLSession.shared.data(for: request)
            let decoder = JSONDecoder()
            decoder.keyDecodingStrategy = .convertFromSnakeCase
            let decoded = try decoder.decode(StandingsResponse.self, from: data)
            
            if let league = decoded.response.first?.league {
                self.standings = league.standings.first ?? []
                self.leagueName = league.name
                self.leagueLogo = league.logo ?? ""
            }
        } catch {
            print("Error fetching standings:", error)
        }
    }
}
