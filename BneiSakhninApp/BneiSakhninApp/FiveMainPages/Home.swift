import SwiftUI

struct Home: View {
    @StateObject private var vm = StandingsViewModel()
    
    var body: some View {
        NavigationView {
            ScrollView {
                VStack(spacing: 8) {
                    if vm.standings.isEmpty {
                        ProgressView("Loading Standings...")
                            .task {
                                await vm.fetchStandings()
                            }
                            .padding(.top, 100)
                    } else {
                        // League header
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
                        .padding(.top, 12)
                        
                        // Header Row
                        HStack(spacing: 6) {
                            Text("#").frame(width: 20)
                            Text("Team")
                                .frame(maxWidth: .infinity, alignment: .leading)
                            Text("MP").frame(width: 28)
                            Text("Goals").frame(width: 50)
                            Text("GD").frame(width: 28)
                            Text("Pts").frame(width: 28)
                        }
                        .font(.caption.bold())
                        .foregroundColor(.gray)
                        .padding(.horizontal, 8)
                        
                        Divider().padding(.horizontal, 8)
                        
                        // Compact Table
                        VStack(spacing: 4) {
                            ForEach(vm.standings) { team in
                                HStack(spacing: 6) {
                                    // Rank
                                    Text("\(team.rank)")
                                        .frame(width: 20)
                                        .foregroundColor(.gray)
                                    
                                    // Logo + Name
                                    HStack(spacing: 4) {
                                        AsyncImage(url: URL(string: team.team.logo)) { img in
                                            img.resizable().scaledToFit()
                                        } placeholder: {
                                            Color.gray.opacity(0.2)
                                        }
                                        .frame(width: 16, height: 16)
                                        .clipShape(Circle())
                                        
                                        Text(team.team.name)
                                            .font(.system(size: 14)) // 16pt bold font
                                            .lineLimit(1)
                                    }
                                    .frame(maxWidth: .infinity, alignment: .leading)
                                    
                                    // MP
                                    Text("\(team.all.played)")
                                        .font(.system(size: 14)) // 16pt bold font
                                        .frame(width: 28)
                                    
                                    // Goals (for–against)
                                    Text("\(team.all.goals.forGoals)-\(team.all.goals.against)")
                                        .font(.system(size: 14)) // 16pt bold font
                                        .frame(width: 50)
                                    
                                    // GD
                                    Text("\(team.goalsDiff)")
                                        .font(.system(size: 14)) // 16pt bold font
                                        .frame(width: 28)
                                    
                                    // Points
                                    Text("\(team.points)")
                                        .font(.system(size: 14)) // 16pt bold font
                                        .frame(width: 28)
                                }
                                .padding(.vertical, 2)
                                .padding(.horizontal, 8)
                                .background(team.rank % 2 == 0 ? Color(.systemGray6) : Color.white)
                                .cornerRadius(6)
                            }
                        }
                    }
                }
                .padding(.bottom, 30)
            }
            .navigationTitle("🏆 Standings")
        }
    }
}
