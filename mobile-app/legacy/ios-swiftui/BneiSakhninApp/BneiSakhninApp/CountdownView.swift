import SwiftUI

struct CountdownView: View {
    let targetDate: Date
    @State private var timeRemaining: (days: Int, hours: Int, minutes: Int, seconds: Int) = (0,0,0,0)
    
    let timer = Timer.publish(every: 1, on: .main, in: .common).autoconnect()
    
    var body: some View {
        HStack(spacing: 8) {
            TimeBlock(value: timeRemaining.days, unit: "Days", color: Color("RedSakh"))
            TimeBlock(value: timeRemaining.hours, unit: "Hrs", color: Color("RedSakh"))
            TimeBlock(value: timeRemaining.minutes, unit: "Min", color: Color("RedSakh"))
            TimeBlock(value: timeRemaining.seconds, unit: "Sec", color: Color("RedSakh"))
        }
        .padding(.vertical ,4)
        .padding(.horizontal,6)
        .background(Color(.systemBackground))
        .cornerRadius(20)
        .shadow(color: Color("RedSakh").opacity(0.2), radius: 6, x: 0, y: 3)
        .onAppear { updateTimeRemaining() }
        .onReceive(timer) { _ in updateTimeRemaining() }
    }
    
    private func updateTimeRemaining() {
        let now = Date()
        let diff = max(Int(targetDate.timeIntervalSince(now)), 0)
        
        let days = diff / 86400
        let hours = (diff % 86400) / 3600
        let minutes = (diff % 3600) / 60
        let seconds = diff % 60
        
        timeRemaining = (days, hours, minutes, seconds)
    }
}

struct TimeBlock: View {
    let value: Int
    let unit: String
    let color: Color
    
    var body: some View {
        VStack(spacing:2) {
            Text("\(value)")
                .font(.system(size: 28, weight: .bold, design: .rounded))
                .foregroundColor(color)
            Text(unit)
                .font(.subheadline)
                .foregroundColor(.secondary)
        }
        .frame(minWidth: 50)
        .padding(6)
        .background(Color(.systemGray6))
        .cornerRadius(12)
        .shadow(color: color.opacity(0.2), radius: 5, x: 0, y: 3)
    }
}
