import Foundation
import UserNotifications

enum AppNotificationKind {
    case matchNext
    case birthday(String) // e.g., contactId

    var id: String {
        switch self {
        case .matchNext: return "match_next_reminder"
        case .birthday(let contactId): return "birthday_" + contactId
        }
    }

    var lastScheduledKey: String {
        switch self {
        case .matchNext: return "lastScheduled_nextFixtureISO"
        case .birthday(let contactId): return "lastScheduled_birthday_" + contactId
        }
    }

    var category: String {
        switch self {
        case .matchNext: return "match.category"
        case .birthday:  return "birthday.category"
        }
    }
}

final class NotificationManager {
    static let shared = NotificationManager()
    private init() {}
    
    private let fgDelegate = NotificationForegroundDelegate()

    func configure() {
        let center = UNUserNotificationCenter.current()
        center.delegate = fgDelegate
        requestAuthorization()
    }
    
    func requestAuthorization() {
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .badge, .sound]) { _, _ in }
    }

    func schedule(at fireDate: Date,
                  kind: AppNotificationKind,
                  title: String,
                  body: String) {
        let defaults = UserDefaults.standard
        let formatter = ISO8601DateFormatter()

        // Skip if same notification already scheduled
        if let last = defaults.string(forKey: kind.lastScheduledKey),
           last == formatter.string(from: fireDate) {
            return
        }

        let comps = Calendar.current.dateComponents([.year, .month, .day, .hour, .minute, .second],
                                                    from: fireDate)
        let trigger = UNCalendarNotificationTrigger(dateMatching: comps, repeats: false)

        let content = UNMutableNotificationContent()
        content.title = title
        content.body = body
        content.sound = .default
        content.categoryIdentifier = kind.category

        // Remove only same-kind pending notifications
        UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: [kind.id])

        let req = UNNotificationRequest(identifier: kind.id, content: content, trigger: trigger)
        UNUserNotificationCenter.current().add(req) { err in
            if err == nil {
                defaults.set(formatter.string(from: fireDate), forKey: kind.lastScheduledKey)
            }
        }
    }
    // MARK: - Testing Helpers
    func resetMatchReminder() {
        UNUserNotificationCenter.current()
            .removePendingNotificationRequests(withIdentifiers: [AppNotificationKind.matchNext.id])
        UserDefaults.standard.removeObject(forKey: AppNotificationKind.matchNext.lastScheduledKey)
    }

    func scheduleTestMatch(in seconds: TimeInterval = 10) {
        let fire = Date().addingTimeInterval(seconds)
        schedule(at: fire,
                 kind: .matchNext,
                 title: "Test: Match Reminder",
                 body: "This is a test firing in \(Int(seconds)) seconds.")
    }
    
    /// Schedule a yearly notification on a given month/day at a specific hour:minute.
    /// Uses the AppNotificationKind.birthday(uid) identifier, and replaces previous one for that uid.
    /// Schedule a yearly birthday notification (repeats every year at 12:00 local time).
    func scheduleYearlyBirthday(for dob: Date, fullName: String?, uid: String) {
        let cal = Calendar.current
        var comps = DateComponents()
        comps.month  = cal.component(.month, from: dob)
        comps.day    = cal.component(.day, from: dob)
        comps.hour   = 12
        comps.minute = 0

        let trigger = UNCalendarNotificationTrigger(dateMatching: comps, repeats: true)

        let name = (fullName?.trimmingCharacters(in: .whitespacesAndNewlines)).flatMap { $0.isEmpty ? nil : $0 }
        let title = "🎉 Happy Birthday\(name.map { ", \($0)" } ?? "")!"
        let body  = "Wishing you a fantastic year ahead."

        let content = UNMutableNotificationContent()
        content.title = title
        content.body = body
        content.sound = .default
        content.categoryIdentifier = AppNotificationKind.birthday(uid).category

        let id = AppNotificationKind.birthday(uid).id
        UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: [id])
        UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: id, content: content, trigger: trigger))
    }
    
    /// Schedule a match reminder with a unique identifier: "match_<fixtureId>_<phase>"
    func scheduleMatchReminder(fixtureId: String,
                               phase: String, // e.g. "D1" or "H2"
                               at fireDate: Date,
                               title: String,
                               body: String) {
        let id = "match_\(fixtureId)_\(phase)"

        let comps = Calendar.current.dateComponents([.year,.month,.day,.hour,.minute,.second], from: fireDate)
        let trigger = UNCalendarNotificationTrigger(dateMatching: comps, repeats: false)

        let content = UNMutableNotificationContent()
        content.title = title
        content.body  = body
        content.sound = .default
        content.categoryIdentifier = "match.category"

        // replace any existing pending request for this fixture+phase
        UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: [id])

        let req = UNNotificationRequest(identifier: id, content: content, trigger: trigger)
        UNUserNotificationCenter.current().add(req, withCompletionHandler: nil)
    }

}




final class NotificationForegroundDelegate: NSObject, UNUserNotificationCenterDelegate {
    func userNotificationCenter(_ center: UNUserNotificationCenter,
                                willPresent notification: UNNotification,
                                withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions)->Void) {
        completionHandler([.banner, .list, .sound]) // show even when app is open
    }
}

