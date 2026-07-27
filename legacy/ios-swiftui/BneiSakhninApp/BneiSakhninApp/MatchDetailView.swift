// MatchDetailView.swift
import SwiftUI

// MARK: - Sakhnin Theme

private enum SakhninTheme {
    static let red      = Color(red: 0.84, green: 0.10, blue: 0.12)
    static let darkRed  = Color(red: 0.60, green: 0.06, blue: 0.08)
    static let black    = Color(red: 0.08, green: 0.08, blue: 0.10)
    static let charcoal = Color(red: 0.18, green: 0.18, blue: 0.20)
    static let silver   = Color.white.opacity(0.85)

    static let headerGradient = LinearGradient(
        colors: [darkRed, red, darkRed],
        startPoint: .topLeading, endPoint: .bottomTrailing
    )

    static let stripeGradient = LinearGradient(
        colors: [black.opacity(0.0), black.opacity(0.06)],
        startPoint: .top, endPoint: .bottom
    )
}

// Tabs shown in the details screen
enum DetailTab: String, CaseIterable, Identifiable {
    case overview = "Overview"
    case stats    = "Stats"
    case events   = "Events"
    var id: String { rawValue }
}

struct MatchDetailView: View {
    let fixture: Fixture

    @StateObject private var statsVM = MatchStatsViewModel()
    @StateObject private var eventsVM = MatchEventsViewModel()

    @State private var selected: DetailTab = .overview

    var body: some View {
        VStack(spacing: 12) {
            headerSection

            // Segmented control to switch tabs
            Picker("", selection: $selected) {
                ForEach(DetailTab.allCases) { tab in
                    Text(tab.rawValue).tag(tab)
                }
            }
            .pickerStyle(.segmented)
            .tint(SakhninTheme.red)
            .padding(.horizontal)

            // Swipe horizontally between tabs
            TabView(selection: $selected) {
                overviewTab.tag(DetailTab.overview)
                statsTab.tag(DetailTab.stats)
                eventsTab.tag(DetailTab.events)
            }
            .tabViewStyle(.page(indexDisplayMode: .automatic))
        }
        .background(pageBackground)
        .navigationTitle("Match Details")
        .navigationBarTitleDisplayMode(.inline)
        .toolbarBackground(.visible, for: .navigationBar)
        .toolbarBackground(SakhninTheme.red.opacity(0.08), for: .navigationBar)
        .task {
            await statsVM.fetchStats(fixtureId: fixture.id)
            await eventsVM.fetchEvents(fixtureId: fixture.id)
        }
    }

    // MARK: - Background

    private var pageBackground: some View {
        ZStack {
            // subtle dark canvas
            Color(.systemBackground)
            // diagonal red/black vibe
            AngularGradient(gradient: Gradient(colors: [
                SakhninTheme.black.opacity(0.06),
                SakhninTheme.red.opacity(0.05),
                SakhninTheme.black.opacity(0.06)
            ]), center: .center)
            .blendMode(.multiply)
        }
        .ignoresSafeArea()
    }
    // MARK: - Header (logos + score/date) + per-team goals inside the red card
    @ViewBuilder
    private var headerSection: some View {
        VStack(spacing: 10) {
            ZStack {
                SakhninTheme.headerGradient
                    .opacity(0.9)
                    .overlay(
                        ZStack {
                            ForEach(0..<5) { i in
                                Rectangle()
                                    .fill(SakhninTheme.stripeGradient)
                                    .rotationEffect(.degrees(-18))
                                    .offset(x: CGFloat(i) * 80 - 120)
                            }
                        }
                        .blendMode(.overlay)
                        .allowsHitTesting(false)
                    )
                    .clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
                    .shadow(color: SakhninTheme.black.opacity(0.25), radius: 12, y: 6)

                VStack(spacing: 12) {
                    // Top: logos + score/status
                    HStack(spacing: 16) {
                        teamBlock(name: fixture.teams.home.name,
                                  logo: fixture.teams.home.logo,
                                  isWinner: fixture.teams.home.winner == true,
                                  highlight: true)

                        Spacer()

                        VStack(spacing: 2) {
                            if let g = fixture.goals, fixture.fixture.status.short != "NS" {
                                Text("\(g.home ?? 0) : \(g.away ?? 0)")
                                    .font(.system(size: 30, weight: .heavy, design: .rounded))
                                    .monospacedDigit()
                                    .foregroundStyle(SakhninTheme.silver)
                                    .shadow(radius: 6)
                            } else {
                                Text(friendlyDate(fixture.fixture.date))
                                    .font(.footnote.weight(.semibold))
                                    .foregroundStyle(.white.opacity(0.9))
                            }

                            Text(fixture.fixture.status.long)
                                .font(.caption2.weight(.medium))
                                .padding(.horizontal, 8)
                                .padding(.vertical, 4)
                                .background(.ultraThinMaterial, in: Capsule())
                                .foregroundStyle(.white)
                        }

                        Spacer()

                        teamBlock(name: fixture.teams.away.name,
                                  logo: fixture.teams.away.logo,
                                  isWinner: fixture.teams.away.winner == true,
                                  highlight: false)
                    }

                    // Bottom: per-team goals columns
                    if eventsVM.isLoading {
                        ProgressView().tint(.white).padding(.top, 2)
                    } else {
                        HStack(alignment: .top, spacing: 16) {
                            // HOME goals (left)
                            VStack(alignment: .leading, spacing: 8) {
                                ForEach(goals(for: fixture.teams.home.name)) { ev in
                                    GoalPillHeader(event: ev,
                                                   teamSide: .home,
                                                   homeName: fixture.teams.home.name,
                                                   awayName: fixture.teams.away.name)
                                }
                                if goals(for: fixture.teams.home.name).isEmpty {
                                    Text("—")
                                        .font(.caption).foregroundStyle(.white.opacity(0.7))
                                }
                            }
                            .frame(maxWidth: .infinity, alignment: .leading)

                            // AWAY goals (right)
                            VStack(alignment: .trailing, spacing: 8) {
                                ForEach(goals(for: fixture.teams.away.name)) { ev in
                                    GoalPillHeader(event: ev,
                                                   teamSide: .away,
                                                   homeName: fixture.teams.home.name,
                                                   awayName: fixture.teams.away.name)
                                }
                                if goals(for: fixture.teams.away.name).isEmpty {
                                    Text("—")
                                        .font(.caption).foregroundStyle(.white.opacity(0.7))
                                }
                            }
                            .frame(maxWidth: .infinity, alignment: .trailing)
                        }
                        .padding(.top, 2)
                    }
                }
                .padding(.horizontal)
                .padding(.vertical, 14)
            }
            .padding(.horizontal)
        }
        .padding(.top, 8)
    }

    // MARK: - Overview tab: two-lane key moments + quick actions
    private var overviewTab: some View {
        List {
            Section {
                TwoLaneTimeline(
                    events: eventsVM.events,
                    homeName: fixture.teams.home.name,
                    awayName: fixture.teams.away.name
                )
                .padding(.vertical, 4)
            } header: {
                ThemedHeader("Key Moments")
            }

            if !eventsVM.cards.isEmpty {
                Section {
                    TwoLaneTimeline(
                        events: eventsVM.cards, // only cards
                        homeName: fixture.teams.home.name,
                        awayName: fixture.teams.away.name
                    )
                    .padding(.vertical, 4)
                } header: {
                    ThemedHeader("Cards")
                }
            }
        }
        .scrollContentBackground(.hidden)
        .background(Color.clear)
        .listStyle(.insetGrouped)
    }

    // MARK: - Stats tab (visual bars + your table)
    @ViewBuilder
    private var statsTab: some View {
        List {
            if statsVM.isLoading {
                Section { ProgressView().frame(maxWidth: .infinity, alignment: .center) }
            } else if let err = statsVM.error {
                Section { Text(err).foregroundColor(.red) }
            } else if statsVM.mergedStats.isEmpty {
                Section { Text("No statistics available.") }
            } else {
                Section {
                    // Compact visual highlights (red vs charcoal)
                    StatBarRow(label: "Ball Possession",
                               left: percent(statsVM.mergedStats, "Ball Possession", side: .home),
                               right: percent(statsVM.mergedStats, "Ball Possession", side: .away))
                    .themed()

                    StatBarRow(label: "Shots on Goal",
                               left: number(statsVM.mergedStats, "Shots on Goal", side: .home),
                               right: number(statsVM.mergedStats, "Shots on Goal", side: .away))
                    .themed()

                    StatBarRow(label: "Total Shots",
                               left: number(statsVM.mergedStats, "Total Shots", side: .home),
                               right: number(statsVM.mergedStats, "Total Shots", side: .away))
                    .themed()

                    StatBarRow(label: "Passes %",
                               left: percent(statsVM.mergedStats, "Passes %", side: .home),
                               right: percent(statsVM.mergedStats, "Passes %", side: .away))
                    .themed()

                    Divider().padding(.vertical, 6)

                    // Your existing 3-column table (styled header)
                    VStack(spacing: 0) {
                        HStack {
                            Text(statsVM.homeTeamName.isEmpty ? fixture.teams.home.name : statsVM.homeTeamName)
                                .font(.footnote).bold()
                                .frame(maxWidth: .infinity, alignment: .leading)
                                .foregroundStyle(SakhninTheme.red)
                            Text("Stat")
                                .font(.footnote).bold()
                                .frame(width: 110, alignment: .center)
                                .foregroundStyle(.secondary)
                            Text(statsVM.awayTeamName.isEmpty ? fixture.teams.away.name : statsVM.awayTeamName)
                                .font(.footnote).bold()
                                .frame(maxWidth: .infinity, alignment: .trailing)
                                .foregroundStyle(SakhninTheme.charcoal)
                        }
                        .padding(.vertical, 6)

                        ForEach(statsVM.mergedStats, id: \.type) { row in
                            Divider()
                            HStack(alignment: .firstTextBaseline) {
                                Text(row.home ?? "–")
                                    .frame(maxWidth: .infinity, alignment: .leading)
                                    .monospacedDigit()

                                Text(row.type)
                                    .font(.subheadline)
                                    .frame(width: 110, alignment: .center)
                                    .lineLimit(1)
                                    .minimumScaleFactor(0.8)

                                Text(row.away ?? "–")
                                    .frame(maxWidth: .infinity, alignment: .trailing)
                                    .monospacedDigit()
                            }
                            .padding(.vertical, 8)
                        }
                    }
                } header: {
                    ThemedHeader("Statistics")
                }
            }
        }
        .scrollContentBackground(.hidden)
        .background(Color.clear)
        .listStyle(.insetGrouped)
    }

    // MARK: - Events tab (full chronological list)
    @ViewBuilder
    private var eventsTab: some View {
        List {
            if eventsVM.isLoading {
                Section { ProgressView().frame(maxWidth: .infinity, alignment: .center) }
            } else if let err = eventsVM.error {
                Section { Text(err).foregroundColor(.red) }
            } else if eventsVM.events.isEmpty {
                Section { Text("No events available.") }
            } else {
                Section {
                    ForEach(sortedTimeline(eventsVM.events)) { ev in
                        EventRow(event: ev,
                                 homeName: fixture.teams.home.name,
                                 awayName: fixture.teams.away.name,
                                 showTypeBadge: true)
                        .listRowBackground(
                            RoundedRectangle(cornerRadius: 12)
                                .fill(Color(.secondarySystemBackground))
                                .overlay(
                                    RoundedRectangle(cornerRadius: 12)
                                        .strokeBorder(SakhninTheme.red.opacity(0.08), lineWidth: 1)
                                )
                        )
                    }
                } header: {
                    ThemedHeader("Timeline")
                }
            }
        }
        .scrollContentBackground(.hidden)
        .background(Color.clear)
        .listStyle(.insetGrouped)
    }

    // MARK: - Helpers (inside the view)

    private enum Side { case home, away }

    private func value(_ stats: [(type:String, home:String?, away:String?)], _ key: String, side: Side) -> String? {
        stats.first(where: { $0.type == key }).map { side == .home ? $0.home : $0.away } ?? nil
    }
    private func percent(_ stats: [(type:String, home:String?, away:String?)], _ key: String, side: Side) -> Double? {
        guard let s = value(stats, key, side: side) else { return nil }
        let clean = s.replacingOccurrences(of: "%", with: "").trimmingCharacters(in: .whitespaces)
        return Double(clean)
    }
    private func number(_ stats: [(type:String, home:String?, away:String?)], _ key: String, side: Side) -> Double? {
        guard let s = value(stats, key, side: side) else { return nil }
        return Double(s)
    }

    private func sortedTimeline(_ arr: [MatchEvent]) -> [MatchEvent] {
        arr.sorted { ($0.time.elapsed, $0.time.extra ?? 0) < ($1.time.elapsed, $1.time.extra ?? 0) }
    }

    private func teamBlock(name: String, logo: String?, isWinner: Bool, highlight: Bool) -> some View {
        VStack(spacing: 6) {
            ZStack {
                if let urlStr = logo, let url = URL(string: urlStr) {
                    AsyncImage(url: url) { img in
                        img.resizable().scaledToFit()
                    } placeholder: {
                        Color.white.opacity(0.12)
                    }
                } else {
                    Color.white.opacity(0.12)
                }
            }
            .frame(width: 52, height: 52)
            .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: 12, style: .continuous)
                    .strokeBorder(highlight ? SakhninTheme.red : Color.white.opacity(0.18), lineWidth: highlight ? 2 : 1)
            )
            .shadow(color: highlight ? SakhninTheme.red.opacity(0.35) : .clear, radius: 8, y: 3)

            Text(name)
                .font(.footnote)
                .multilineTextAlignment(.center)
                .foregroundStyle(isWinner ? .white : .white.opacity(0.9))
                .lineLimit(2)
                .minimumScaleFactor(0.8)
        }
        .frame(maxWidth: 120)
    }

    private func friendlyDate(_ iso: String) -> String {
        let f = ISO8601DateFormatter()
        guard let d = f.date(from: iso) else { return iso }
        let out = DateFormatter()
        out.dateStyle = .medium
        out.timeStyle = .short
        return out.string(from: d)
    }
    
    private func goals(for teamName: String) -> [MatchEvent] {
        eventsVM.goals
            .filter { $0.team.name == teamName }
            .sorted { ($0.time.elapsed, $0.time.extra ?? 0) < ($1.time.elapsed, $1.time.extra ?? 0) }
    }

}

// MARK: - Section Header

private struct ThemedHeader: View {
    let text: String
    init(_ text: String) { self.text = text }

    var body: some View {
        HStack(spacing: 8) {
            RoundedRectangle(cornerRadius: 2)
                .fill(SakhninTheme.red)
                .frame(width: 4, height: 16)
            Text(text)
                .textCase(nil)
                .font(.subheadline.weight(.semibold))
                .foregroundStyle(SakhninTheme.charcoal)
        }
        .padding(.bottom, 2)
    }
}

// MARK: - Small reusable views

// A compact, horizontally scrollable goal chip used under the score.
struct GoalPill: View {
    let event: MatchEvent
    let homeName: String
    let awayName: String

    var body: some View {
        HStack(spacing: 6) {
            Image(systemName: "soccerball")
                .foregroundStyle(.white)
            Text(minuteString(event.time)).monospacedDigit()
                .foregroundStyle(.white)
            Text("·").foregroundStyle(.white.opacity(0.6))
            Text((event.player?.name ?? "Unknown")).lineLimit(1)
                .foregroundStyle(.white)
            if let a = event.assist?.name, !a.isEmpty {
                Text("(A: \(a))").foregroundStyle(.white.opacity(0.8))
            }
            Text("·").foregroundStyle(.white.opacity(0.6))
            Text(shortTeam(event.team.name))
                .foregroundStyle(.white.opacity(0.8))
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 7)
        .background(
            LinearGradient(colors: [SakhninTheme.red, SakhninTheme.darkRed],
                           startPoint: .topLeading, endPoint: .bottomTrailing)
        )
        .overlay(
            Capsule().strokeBorder(.white.opacity(0.15), lineWidth: 1)
        )
        .clipShape(Capsule())
        .shadow(color: SakhninTheme.red.opacity(0.3), radius: 6, y: 3)
    }

    private func minuteString(_ t: MatchEvent.EventTime) -> String {
        t.extra != nil ? "\(t.elapsed)'+\(t.extra!)" : "\(t.elapsed)'"
    }
    private func shortTeam(_ name: String) -> String {
        if name == homeName { return "Home" }
        if name == awayName { return "Away" }
        return name
    }
}

// The row used in the full timeline list.
struct EventRow: View {
    let event: MatchEvent
    let homeName: String
    let awayName: String
    var showTypeBadge: Bool = false

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: 10) {
            Text(minuteString(event.time))
                .font(.subheadline).monospacedDigit()
                .frame(width: 48, alignment: .leading)
                .foregroundStyle(.secondary)

            Image(systemName: iconName)
                .imageScale(.medium)
                .foregroundStyle(cardTint)

            VStack(alignment: .leading, spacing: 2) {
                HStack(spacing: 6) {
                    Text(event.player?.name ?? "Unknown")
                        .font(.subheadline).bold()
                    if let assist = event.assist?.name, !assist.isEmpty, event.type == "Goal" {
                        Text("(Assist: \(assist))").font(.footnote).foregroundStyle(.secondary)
                    }
                }
                HStack(spacing: 6) {
                    Text(event.detail)
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                    Text("·")
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                    Text(event.team.name == homeName ? "Home" : (event.team.name == awayName ? "Away" : event.team.name))
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                }
                if let c = event.comments, !c.isEmpty {
                    Text(c).font(.footnote).foregroundStyle(.secondary)
                }
            }

            Spacer()

            if showTypeBadge {
                Text(event.type)
                    .font(.caption2.weight(.semibold))
                    .padding(.horizontal, 8)
                    .padding(.vertical, 4)
                    .background(Capsule().fill(SakhninTheme.red.opacity(0.12)))
                    .overlay(Capsule().strokeBorder(SakhninTheme.red.opacity(0.25), lineWidth: 1))
                    .foregroundStyle(SakhninTheme.charcoal)
            }
        }
        .padding(.vertical, 6)
    }

    private var iconName: String {
        switch (event.type, event.detail) {
        case ("Goal", _): return "soccerball"
        case ("Card", "Yellow Card"): return "rectangle.fill"
        case ("Card", "Red Card"): return "rectangle.fill"
        case ("subst", _): return "arrow.triangle.2.circlepath"
        case ("VAR", _): return "video"
        default: return "circle"
        }
    }

    private var cardTint: Color {
        switch (event.type, event.detail) {
        case ("Card", "Yellow Card"): return .yellow
        case ("Card", "Red Card"):    return .red
        default:                      return SakhninTheme.red
        }
    }

    private func minuteString(_ t: MatchEvent.EventTime) -> String {
        t.extra != nil ? "\(t.elapsed)'+\(t.extra!)" : "\(t.elapsed)'"
    }
}

// MARK: - Two-lane timeline (grouped by minute) + KO / HT / FT markers
struct TwoLaneTimeline: View {
    let events: [MatchEvent]
    let homeName: String
    let awayName: String

    // A sortable minute key (e.g., 35' or 45+2')
    private struct MinuteKey: Hashable, Comparable {
        let elapsed: Int
        let extra: Int?

        static func < (lhs: MinuteKey, rhs: MinuteKey) -> Bool {
            if lhs.elapsed != rhs.elapsed { return lhs.elapsed < rhs.elapsed }
            return (lhs.extra ?? 0) < (rhs.extra ?? 0)
        }

        var display: String {
            if let e = extra { return "\(elapsed)'+\(e)" }
            return "\(elapsed)'"
        }
    }

    // We still display only goals/cards...
    private var filtered: [MatchEvent] {
        events
            .filter { $0.type == "Goal" || $0.type == "Card" }
            .sorted { ($0.time.elapsed, $0.time.extra ?? 0) < ($1.time.elapsed, $1.time.extra ?? 0) }
    }

    // ...but we compute halftime/fulltime from ALL events:
    private var halftimeKey: MinuteKey {
        let extrasAt45 = events
            .filter { $0.time.elapsed == 45 }
            .compactMap { $0.time.extra }
        if let maxExtra = extrasAt45.max() {
            return MinuteKey(elapsed: 45, extra: maxExtra)     // e.g., 45′+4
        }
        return MinuteKey(elapsed: 45, extra: nil)               // 45′ when no info
    }

    private var fulltimeKey: MinuteKey {
        // sort all events chronologically
        let all = events.sorted {
            ($0.time.elapsed, $0.time.extra ?? 0) < ($1.time.elapsed, $1.time.extra ?? 0)
        }

        // prefer any event in extra time (>=90)
        if let last90 = all.last(where: { $0.time.elapsed >= 90 }) {
            return MinuteKey(elapsed: last90.time.elapsed, extra: last90.time.extra)
        }

        // if no events ≥90 but match clearly went beyond 90 (penalties etc.)
        if all.contains(where: { $0.time.elapsed >= 105 }) {
            if let last120 = all.last(where: { $0.time.elapsed >= 120 }) {
                return MinuteKey(elapsed: last120.time.elapsed, extra: last120.time.extra)
            }
            return MinuteKey(elapsed: 120, extra: nil)
        }

        // fallback: assume full time = 90′
        return MinuteKey(elapsed: 90, extra: nil)
    }


    // Build: [minute : (home:[events], away:[events])]
    private var byMinute: [(key: MinuteKey, home: [MatchEvent], away: [MatchEvent])] {
        var dict: [MinuteKey: (home: [MatchEvent], away: [MatchEvent])] = [:]

        for ev in filtered {
            let k = MinuteKey(elapsed: ev.time.elapsed, extra: ev.time.extra)
            var entry = dict[k] ?? (home: [], away: [])
            if ev.team.name == homeName {
                entry.home.append(ev)
            } else if ev.team.name == awayName {
                entry.away.append(ev)
            } else {
                // if neutral/unknown, put left by default
                entry.home.append(ev)
            }
            dict[k] = entry
        }

        return dict.map { (key: $0.key, home: $0.value.home, away: $0.value.away) }
                   .sorted { $0.key < $1.key }
    }

    // Interleave markers: KO at top, HT between 1H and 2H, FT at end
    // Interleave markers: KO at top, HT after all 45′+X, FT at end
    private var rowsWithMarkers: [Row] {
        var rows: [Row] = []

        // Always show Kick-off at top (0')
        rows.append(.marker(MarkerRow.Kind.kickoff, MinuteKey(elapsed: 0, extra: nil)))

        // Minute rows (ordered)
        let minutes = byMinute
        for m in minutes {
            rows.append(.minute(m))
        }

        // Find where to place Half-time:
        // 1) after the *last* 45′(+X) row if exists
        // 2) otherwise after the last row with elapsed < 46 (i.e., before second half)
        // 3) otherwise immediately after KO if no minute rows exist
        let last45Index = minutes.lastIndex(where: { $0.key.elapsed == 45 })
        let last1HIndex = minutes.lastIndex(where: { $0.key.elapsed < 46 })

        // rows has 1 extra item at start (KO), so offset by +1
        let insertAt: Int
        if let idx = last45Index {
            insertAt = 1 + idx + 1 // after that minute row
        } else if let idx = last1HIndex {
            insertAt = 1 + idx + 1 // after last first-half minute
        } else {
            insertAt = 1 // right after KO
        }

        rows.insert(.marker(MarkerRow.Kind.halftime, halftimeKey), at: min(insertAt, rows.count))

        // Full-time marker (use last minute key if available, else default to 90')
        let ftKey = fulltimeKey ?? MinuteKey(elapsed: 90, extra: nil)
        rows.append(.marker(MarkerRow.Kind.fulltime, ftKey))

        return rows
    }

    private enum Row {
        case minute((key: MinuteKey, home: [MatchEvent], away: [MatchEvent]))
        case marker(MarkerRow.Kind, MinuteKey)
    }

    var body: some View {
        VStack(spacing: 10) {
            HStack {
                Text(homeName).font(.footnote).bold().frame(maxWidth: .infinity, alignment: .leading)
                Text("Minute").font(.footnote.weight(.semibold)).frame(width: 62)
                Text(awayName).font(.footnote).bold().frame(maxWidth: .infinity, alignment: .trailing)
            }

            ForEach(Array(rowsWithMarkers.enumerated()), id: \.offset) { pair in
                let row = pair.element
                switch row {
                case .marker(let kind, let key):
                    MarkerRow(kind: kind, minuteText: key.display)
                        .padding(.vertical, 4)

                case .minute(let data):
                    HStack(alignment: .top, spacing: 8) {
                        // Home cell (can contain multiple events at same minute)
                        if data.home.isEmpty {
                            Spacer().frame(maxWidth: .infinity)
                        } else {
                            VStack(alignment: .leading, spacing: 6) {
                                ForEach(data.home, id: \.id) { ev in
                                    MomentPill(event: ev, alignment: .leading)
                                }
                            }
                            .frame(maxWidth: .infinity, alignment: .leading)
                        }

                        // Minute in the middle
                        Text(data.key.display)
                            .font(.caption.weight(.semibold))
                            .monospacedDigit()
                            .padding(.horizontal, 8)
                            .padding(.vertical, 4)
                            .background(
                                Capsule()
                                    .fill(SakhninTheme.red.opacity(0.10))
                            )
                            .overlay(
                                Capsule().strokeBorder(SakhninTheme.red.opacity(0.25), lineWidth: 1)
                            )
                            .frame(width: 62)

                        // Away cell (can contain multiple events at same minute)
                        if data.away.isEmpty {
                            Spacer().frame(maxWidth: .infinity)
                        } else {
                            VStack(alignment: .trailing, spacing: 6) {
                                ForEach(data.away, id: \.id) { ev in
                                    MomentPill(event: ev, alignment: .trailing)
                                }
                            }
                            .frame(maxWidth: .infinity, alignment: .trailing)
                        }
                    }
                }
            }
        }
    }
}

// MARK: - Center marker row (KO / HT / FT)
struct MarkerRow: View {
    enum Kind { case kickoff, halftime, fulltime }

    let kind: Kind
    let minuteText: String

    var body: some View {
        HStack(spacing: 8) {
            line
            label
            line
        }
        .frame(maxWidth: .infinity)
    }

    private var label: some View {
        HStack(spacing: 6) {
            Image(systemName: icon)
                .imageScale(.small)
                .foregroundStyle(.white)
            Text(title)
                .font(.footnote).bold()
                .foregroundStyle(.white)
            Text("· \(minuteText)")
                .font(.caption)
                .foregroundStyle(.white.opacity(0.9))
        }
        .padding(.horizontal, 10)
        .padding(.vertical, 6)
        .background(
            LinearGradient(colors: [SakhninTheme.red, SakhninTheme.darkRed],
                           startPoint: .topLeading, endPoint: .bottomTrailing)
        , in: Capsule())
        .overlay(Capsule().strokeBorder(.white.opacity(0.18), lineWidth: 1))
        .shadow(color: SakhninTheme.red.opacity(0.35), radius: 6, y: 3)
    }

    private var line: some View {
        Rectangle()
            .frame(height: 1)
            .foregroundStyle(SakhninTheme.black.opacity(0.15))
    }

    private var icon: String {
        switch kind {
        case .kickoff:  return "soccerball"
        case .halftime: return "flag"
        case .fulltime: return "checkered.flag"
        }
    }

    private var title: String {
        switch kind {
        case .kickoff:  return "Kick-off"
        case .halftime: return "Half-time"
        case .fulltime: return "Full-time"
        }
    }
}



// MARK: - Moment pill (colorful chip for a goal or a card)
struct MomentPill: View {
    let event: MatchEvent
    var alignment: Alignment = .leading

    var body: some View {
        HStack(spacing: 6) {
            Image(systemName: icon)
                .imageScale(.small)
                .foregroundStyle(iconColor)

            Text(event.player?.name ?? (event.type == "Card" ? "Card" : "Goal"))
                .font(.subheadline.weight(.semibold))
                .lineLimit(1)

            if event.type == "Goal", let assist = event.assist?.name, !assist.isEmpty {
                Text("(A: \(assist))")
                    .font(.caption)
                    .foregroundStyle(.secondary)
                    .lineLimit(1)
            }
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 7)
        .background(
            LinearGradient(
                colors: bgGradient,
                startPoint: .topLeading,
                endPoint: .bottomTrailing
            )
        )
        .clipShape(Capsule())
        .overlay(
            Capsule().strokeBorder(.white.opacity(0.12), lineWidth: 1)
        )
        .shadow(color: shadowColor, radius: 6, y: 3)
        .frame(maxWidth: .infinity, alignment: alignment)
    }

    private var icon: String {
        switch (event.type, event.detail) {
        case ("Goal", _):                return "soccerball"
        case ("Card", "Yellow Card"):    return "rectangle.fill"
        case ("Card", "Red Card"):       return "rectangle.fill"
        default:                         return "circle.fill"
        }
    }
    private var iconColor: Color {
        switch (event.type, event.detail) {
        case ("Card", "Yellow Card"): return .yellow
        case ("Card", "Red Card"):    return .red
        default:                      return .white
        }
    }
    private var bgGradient: [Color] {
        switch (event.type, event.detail) {
        case ("Goal", _):             return [SakhninTheme.red.opacity(0.85), SakhninTheme.darkRed.opacity(0.85)]
        case ("Card", "Yellow Card"): return [Color.yellow.opacity(0.85), Color.orange.opacity(0.85)]
        case ("Card", "Red Card"):    return [Color.red.opacity(0.85), Color.red.opacity(0.6)]
        default:                      return [SakhninTheme.charcoal.opacity(0.9), SakhninTheme.black.opacity(0.9)]
        }
    }
    private var shadowColor: Color {
        switch (event.type, event.detail) {
        case ("Goal", _):             return SakhninTheme.red.opacity(0.35)
        case ("Card", "Yellow Card"): return Color.orange.opacity(0.35)
        case ("Card", "Red Card"):    return Color.red.opacity(0.35)
        default:                      return Color.black.opacity(0.25)
        }
    }
}

// MARK: - StatBarRow: small left/right bars for a headline comparison
struct StatBarRow: View {
    let label: String
    let left: Double?
    let right: Double?

    private var normalized: (Double, Double) {
        let l = max(0, left ?? 0)
        let r = max(0, right ?? 0)
        let total = max(1, l + r)
        return (l / total, r / total)
    }

    var body: some View {
        VStack(spacing: 6) {
            HStack {
                Text(label).font(.footnote.weight(.semibold))
                Spacer()
                if let l = left, let r = right {
                    Text(formatValue(l)).font(.caption).foregroundStyle(.secondary)
                    Text("·").font(.caption).foregroundStyle(.tertiary)
                    Text(formatValue(r)).font(.caption).foregroundStyle(.secondary)
                }
            }
            GeometryReader { geo in
                HStack(spacing: 3) {
                    RoundedRectangle(cornerRadius: 4)
                        .fill(LinearGradient(colors: [SakhninTheme.red, SakhninTheme.darkRed], startPoint: .leading, endPoint: .trailing))
                        .frame(width: geo.size.width * normalized.0, height: 8)

                    RoundedRectangle(cornerRadius: 4)
                        .fill(LinearGradient(colors: [SakhninTheme.charcoal, SakhninTheme.black], startPoint: .leading, endPoint: .trailing))
                        .frame(width: geo.size.width * normalized.1, height: 8)
                        .opacity(0.85)
                }
            }
            .frame(height: 8)
        }
        .padding(.vertical, 4)
    }

    private func formatValue(_ v: Double) -> String {
        if abs(v - round(v)) < 0.001 { return String(Int(round(v))) }
        return String(format: "%.0f%%", v)
    }
}

// Quick theme sugar
private extension StatBarRow {
    func themed() -> some View {
        self
            .padding(10)
            .background(
                RoundedRectangle(cornerRadius: 12)
                    .fill(Color(.secondarySystemBackground))
                    .overlay(
                        RoundedRectangle(cornerRadius: 12)
                            .strokeBorder(SakhninTheme.red.opacity(0.08), lineWidth: 1)
                    )
            )
    }
}

// A compact pill styled for the red header background, aligned per team side.
struct GoalPillHeader: View {
    enum TeamSide { case home, away }

    let event: MatchEvent
    let teamSide: TeamSide
    let homeName: String
    let awayName: String

    var body: some View {
        HStack(spacing: 6) {
            if teamSide == .away { Spacer(minLength: 0) }

            Image(systemName: "soccerball")
                .imageScale(.small)
                .foregroundStyle(.white)

            Text(minuteString(event.time))
                .font(.caption).monospacedDigit()
                .foregroundStyle(.white)

            Text("·").foregroundStyle(.white.opacity(0.7))

            Text(event.player?.name ?? "Unknown")
                .font(.caption).foregroundStyle(.white)
                .lineLimit(1)

            if let a = event.assist?.name, !a.isEmpty {
                Text("(A: \(a))")
                    .font(.caption2).foregroundStyle(.white.opacity(0.85))
                    .lineLimit(1)
            }

            if teamSide == .home { Spacer(minLength: 0) }
        }
        .padding(.horizontal, 10)
        .padding(.vertical, 6)
        .background(
            Capsule().fill(Color.black.opacity(0.25))
                .background(
                    Capsule().strokeBorder(.white.opacity(0.15), lineWidth: 1)
                )
        )
        .shadow(color: .black.opacity(0.2), radius: 2, y: 1)
    }

    private func minuteString(_ t: MatchEvent.EventTime) -> String {
        t.extra != nil ? "\(t.elapsed)'+\(t.extra!)" : "\(t.elapsed)'"
    }
}

