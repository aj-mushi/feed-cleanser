import Foundation

enum Platform: String, CaseIterable, Identifiable {
    case ig, tt, x, th
    var id: String { rawValue }
    var name: String { switch self { case .ig: "Instagram"; case .tt: "TikTok"; case .x: "X"; case .th: "Threads" } }
    func page(_ handle: String) -> URL? {
        guard handle.range(of: "^[A-Za-z0-9_][A-Za-z0-9._]*$", options: .regularExpression) != nil else { return nil }
        let page = switch self { case .ig: "https://www.instagram.com/\(handle)/"; case .tt: "https://www.tiktok.com/@\(handle)"; case .x: "https://x.com/\(handle)"; case .th: "https://www.threads.com/@\(handle)" }
        return URL(string: page)
    }
    var logo: String { switch self { case .ig: "logo-instagram"; case .tt: "logo-tiktok"; case .x: "logo-x"; case .th: "logo-threads" } }
}

/// One followed account. The short names match the documents the web app saves.
struct Account: Codable, Identifiable, Equatable {
    var p: String, h: String
    var n: String?, y: String?, k: String?, d: String?, s: String?, g: String?, r: String?
    var f: Int?, b: Int?, c: Int?, pr: Int?, m: Int?, km: Int?
    var t: [String]?

    var id: String { p + ":" + h.lowercased() }
    var name: String { (n ?? "").isEmpty ? h : n! }
    var topics: [String] { t ?? [] }
    var decision: String { d ?? "" }
    var platform: Platform { Platform(rawValue: p) ?? .ig }
    var initials: String {
        let letters = String(name.filter { $0.isLetter || $0.isNumber }.prefix(2))
        return letters.isEmpty ? "?" : letters
    }
}

enum Verdict: String { case fits, kept, off, unsure, neutral, person, unread, gone }

enum Evidence: String {
    case you, dir, ai, hint, guess, none
    var label: String {
        switch self {
        case .you: "Confirmed by you"
        case .dir: "Official account"
        case .ai: "AI suggestion"
        case .hint: "Name hint only"
        case .guess: "No evidence"
        case .none: "Not read yet"
        }
    }
}

struct Judgement: Equatable { var verdict: Verdict; var why: String; var up: [String] = []; var down: [String] = [] }

/// The web app's scoring rules (web/core.js). Tests compare the two on every case, so change both together.
enum Rules {
    static func evidence(_ a: Account) -> Evidence {
        if a.m == 1 { return .you }
        if a.s == "dir" { return .dir }
        switch a.c ?? 0 { case 0: return .none; case 1: return .guess; case 2: return .hint; default: return .ai }
    }

    static func judge(_ a: Account, _ w: [String: Int], back: Bool = false) -> Judgement {
        if a.decision == "done" { return .init(verdict: .gone, why: "You marked this account as unfollowed.") }
        if a.k == "person" { return .init(verdict: .person, why: (a.km == 1 ? "You marked this as someone you know" : "Looks like someone you know") + ", so it is never suggested for unfollowing.") }
        if a.pr == 1 { return .init(verdict: .kept, why: "You protected this account, so it stays off every unfollow list.") }
        if a.decision == "keep" { return .init(verdict: .kept, why: "You chose to keep this one.") }
        if back && a.b == 1 && a.decision != "queue" { return .init(verdict: .person, why: "Follows you back, and your rule protects those accounts.") }
        let c = a.c ?? 0
        if c == 0 { return .init(verdict: .unread, why: "The AI has not looked at this one yet.") }
        if c < 2 || a.topics.isEmpty { return .init(verdict: .unsure, why: "Not enough to go on. Open the profile, or set its topics yourself.") }
        let up = a.topics.filter { (w[$0] ?? 0) > 0 }, down = a.topics.filter { (w[$0] ?? 0) < 0 }
        if !up.isEmpty && !down.isEmpty { return .init(verdict: .unsure, why: "Mixed: \(list(up, "more")), but \(list(down, "less")).", up: up, down: down) }
        if !up.isEmpty { return .init(verdict: .fits, why: "You want more \(up.joined(separator: " and ")).", up: up, down: down) }
        if !down.isEmpty { return .init(verdict: .off, why: "You want less \(down.joined(separator: " and ")).", up: up, down: down) }
        return .init(verdict: .neutral, why: "\(a.topics[0]) is neither on your more list nor your less list.")
    }

    static func canBulk(_ a: Account, _ w: [String: Int], back: Bool = false) -> Bool {
        a.pr != 1 && !["keep", "queue", "done"].contains(a.decision) && evidence(a) != .hint && judge(a, w, back: back).verdict == .off
    }

    private static func list(_ l: [String], _ side: String) -> String { l.joined(separator: " and ") + (l.count > 1 ? " are" : " is") + " on your \(side) list" }
}

/// Every account lands in exactly one group. Personal and unfollowed accounts are left out of the score.
struct Tally: Equatable {
    private(set) var counts: [Verdict: Int] = [:]
    private(set) var queued = 0, pool = 0, read = 0
    var enough: Bool { pool > 0 && Double(read) / Double(pool) >= 0.6 }
    var score: Int? { read > 0 ? Int((Double(self[.fits] + self[.kept]) * 100 / Double(read) + 0.5).rounded(.down)) : nil }
    subscript(_ v: Verdict) -> Int { counts[v] ?? 0 }

    init(_ list: [Account], _ w: [String: Int], back: Bool = false) {
        for a in list { counts[Rules.judge(a, w, back: back).verdict, default: 0] += 1; if a.decision == "queue" { queued += 1 } }
        pool = list.count - self[.gone] - self[.person]; read = pool - self[.unread]
    }
}
