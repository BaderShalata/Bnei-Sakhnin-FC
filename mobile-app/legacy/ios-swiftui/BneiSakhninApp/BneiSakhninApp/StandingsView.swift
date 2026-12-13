import SwiftUI

struct StandingsView: View {
    @StateObject private var vm = StandingsViewModel()
    
    // MARK: - Detect Bnei Sakhnin
    func isBneiSakhnin(_ name: String) -> Bool {
        let lower = name.lowercased()
        return lower.contains("sakhnin") 
    }

    var body: some View {
        ScrollView {
            VStack(spacing: 2) {

                if vm.standings.isEmpty {
                    ProgressView("Loading Standings...")
                        .task { await vm.fetchStandings() }
                        .padding(.top, 8)
                } else {

                    // MARK: - League Header
                    HStack(spacing: 8) {
                        if let url = URL(string: vm.leagueLogo) {
                            AsyncImage(url: url) { img in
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

                    // MARK: - Column Headers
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

                    // MARK: - Standings List
                    VStack(spacing: 4) {
                        ForEach(vm.standings) { team in
                            
                            let isSakhnin = isBneiSakhnin(team.team.name)

                            HStack(spacing: 6) {
                                Text("\(team.rank)")
                                    .frame(width: 20)
                                    .foregroundColor(isSakhnin ? .white : .primary)

                                // TEAM LOGO + NAME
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
                                        .foregroundColor(isSakhnin ? .white : .primary)
                                        .lineLimit(1)
                                }
                                .frame(maxWidth: .infinity, alignment: .leading)

                                Text("\(team.all.played)")
                                    .frame(width: 28)
                                    .foregroundColor(isSakhnin ? .white : .primary)

                                Text("\(team.all.goals.forGoals)-\(team.all.goals.against)")
                                    .frame(width: 50)
                                    .foregroundColor(isSakhnin ? .white : .primary)

                                Text("\(team.goalsDiff)")
                                    .frame(width: 28)
                                    .foregroundColor(isSakhnin ? .white : .primary)

                                Text("\(team.points)")
                                    .frame(width: 28)
                                    .foregroundColor(isSakhnin ? .white : .primary)
                            }
                            .padding(.vertical, 6)
                            .padding(.horizontal, 8)
                            .background(
                                isSakhnin
                                ? Color("RedSakh")     // Your custom red
                                : (team.rank % 2 == 0 ? Color(.systemGray6) : Color.white)
                            )
                            .cornerRadius(8)
                        }
                    }
                    .padding(.bottom, 30)
                }
            }
        }
    }
}
