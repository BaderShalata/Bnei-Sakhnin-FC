//
//  MatchEventsAPI.swift
//  BneiSakhninApp
//
//  Created by טארק שואהנה on 08/11/2025.
//

// MatchEventsAPI.swift
import Foundation

struct EventsResponse: Codable {
    let response: [MatchEvent]
}

struct MatchEvent: Codable, Identifiable {
    var id: String { "\(time.elapsed)-\(team.id)-\(type)-\(detail)-\(player?.id ?? -1)-(UUID().uuidString.prefix(6))" }

    let time: EventTime
    let team: EventTeam
    let player: EventPlayer?
    let assist: EventPlayer?
    let type: String        // "Goal", "Card", "subst", "VAR", etc.
    let detail: String      // "Normal Goal", "Yellow Card", "Red Card", etc.
    let comments: String?

    struct EventTime: Codable {
        let elapsed: Int    // minute
        let extra: Int?     // stoppage-time minute
    }

    struct EventTeam: Codable {
        let id: Int
        let name: String
        let logo: String?
    }

    struct EventPlayer: Codable {
        let id: Int?
        let name: String?
    }
}

@MainActor
final class MatchEventsViewModel: ObservableObject {
    @Published var isLoading = false
    @Published var error: String?
    @Published var events: [MatchEvent] = []

    // Convenience filtered views
    var goals: [MatchEvent] {
        events.filter { $0.type == "Goal" }
              .sorted { ($0.time.elapsed, $0.time.extra ?? 0) < ($1.time.elapsed, $1.time.extra ?? 0) }
    }
    var cards: [MatchEvent] {
        events.filter { $0.type == "Card" }
              .sorted { ($0.time.elapsed, $0.time.extra ?? 0) < ($1.time.elapsed, $1.time.extra ?? 0) }
    }

    func fetchEvents(fixtureId: Int, apiKey: String? = AppSecrets.footballAPIKey) async {
        isLoading = true
        error = nil
        events = []

        guard let apiKey else {
            self.error = "Match events are unavailable: FOOTBALL_API_KEY is not configured"
            self.isLoading = false
            return
        }

        guard let url = URL(string: "https://v3.football.api-sports.io/fixtures/events?fixture=\(fixtureId)") else {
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
            let decoded = try decoder.decode(EventsResponse.self, from: data)
            self.events = decoded.response
        } catch {
            self.error = "Failed to load events: \(error.localizedDescription)"
        }

        isLoading = false
    }
}
