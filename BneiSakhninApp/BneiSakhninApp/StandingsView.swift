import SwiftUI

struct StandingsView: View {
    @StateObject private var vm = StandingsViewModel()

    var body: some View {
        ScrollView { // optional: makes content scrollable
            VStack(spacing: 8) {
                if vm.standings.isEmpty {
                    ProgressView("Loading Standings...")
                        .task { await vm.fetchStandings() }
                        .padding(.top, 8)
                } else {
                    // League Header
                    HStack(spacing: 8) {
                        if let logoURL = URL(string: vm.leagueLogo) {
                            AsyncImage(url: logoURL) { img in
                                img.resizable().scaledToFit()
                            } placeholder: {
                                Color.gray.opacity(0.2)
                            }
                            .frame(width: 26, height: 26)
                            .clipShape(Circle())
                        }

                        Text(vm.leagueName)
                            .font(.headline)
                            .bold()
                    }
                    .padding(.horizontal)
                    .padding(.top, 4)

                    // Column headers
                    HStack(spacing: 6) {
                        Text("#").frame(width: 20)
                        Text("Team").frame(maxWidth: .infinity, alignment: .leading)
                        Text("MP").frame(width: 28)
                        Text("Goals").frame(width: 50)
                        Text("GD").frame(width: 28)
                        Text("Pts").frame(width: 28)
                    }
                    .font(.caption.bold())
                    .foregroundColor(.gray)
                    .padding(.horizontal, 8)

                    Divider().padding(.horizontal, 8)

                    // Standings List
                    VStack(spacing: 4) {
                        ForEach(vm.standings) { team in
                            HStack(spacing: 6) {
                                Text("\(team.rank)").frame(width: 20)
                                HStack(spacing: 4) {
                                    AsyncImage(url: URL(string: team.team.logo)) { img in
                                        img.resizable().scaledToFit()
                                    } placeholder: {
                                        Color.gray.opacity(0.2)
                                    }
                                    .frame(width: 16, height: 16)
                                    .clipShape(Circle())

                                    Text(team.team.name)
                                        .font(.system(size: 14))
                                        .lineLimit(1)
                                        .foregroundColor(team.team.name.lowercased() == "bnei sakhnin" ? .white : .primary)
                                }
                                .frame(maxWidth: .infinity, alignment: .leading)

                                Text("\(team.all.played)").frame(width: 28)
                                Text("\(team.all.goals.forGoals)-\(team.all.goals.against)").frame(width: 50)
                                Text("\(team.goalsDiff)").frame(width: 28)
                                Text("\(team.points)").frame(width: 28)
                            }
                            .padding(.vertical, 2)
                            .padding(.horizontal, 8)
                            .background(
                                team.team.name.lowercased() == "bnei sakhnin"
                                    ? Color("RedSakh")
                                    : (team.rank % 2 == 0 ? Color(.systemGray6) : Color.white)
                            )
                            .cornerRadius(6)
                        }
                    }
                    .padding(.bottom, 30)
                }
            }
        }
    }
}
