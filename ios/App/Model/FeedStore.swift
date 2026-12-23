import SwiftUI

enum Decision { case queue, keep, protect, done, clear }

/// Everything on screen comes from here: the invented sample, or the person's own list after signing in.
/// Decisions stay on this screen for now. Nothing is written back to the saved list.
@MainActor @Observable
final class FeedStore {
    enum Phase: Equatable { case sample, loading, live, imported, failed(String) }
    private(set) var phase = Phase.sample
    private(set) var accounts: [Account]
    private(set) var weights: [String: Int]
    private(set) var topics: [String]
    private(set) var back = false
    private(set) var suggestions: [Suggestion] = FeedStore.examples
    private(set) var view = Snapshot()
    var platform: Platform? { didSet { refresh() } }
    @ObservationIgnored private var past: [Account] = []
    @ObservationIgnored private var place: [String: Int] = [:]
    @ObservationIgnored let backend: Backend
    @ObservationIgnored private let sample: Sample

    struct Sample: Decodable { var topics: [String]; var weights: [String: Int]; var accounts: [Account] }

    /// Worked out once after each change, so a list of thousands stays quick.
    struct Snapshot {
        var following: [Account] = [], judged: [String: Judgement] = [:], tally = Tally([], [:])
        var offTopic: [Account] = [], pending: [Account] = [], queue: [Account] = [], kept: [Account] = []
        var groups: [(name: String, list: [Account])] = []
    }

    init(_ sample: Sample = FeedStore.bundled(), backend: Backend? = nil) {
        self.sample = sample; topics = sample.topics; weights = sample.weights; accounts = sample.accounts; self.backend = backend ?? Backend(); refresh()
    }
    nonisolated static func bundled() -> Sample {
        guard let url = Bundle.main.url(forResource: "sample", withExtension: "json"), let data = try? Data(contentsOf: url),
              let sample = try? JSONDecoder().decode(Sample.self, from: data) else { fatalError("sample.json is missing from the app") }
        return sample
    }

    // MARK: The person's own list

    var isLive: Bool { phase == .live }
    /// True when the accounts on screen are the person's own, not the invented sample.
    var isReal: Bool { phase == .live || phase == .imported }
    var email: String { backend.login?.email ?? "" }
    var firstName: String { backend.login?.name.split(separator: " ").first.map(String.init) ?? "" }

    func open() async {
        guard backend.login != nil, phase != .loading else { return }
        let before = phase; phase = .loading
        do { adopt(try await backend.load()) }
        catch BackendError.signedOut { show(sample); phase = .failed("You were signed out. Sign in again.") }
        catch { phase = before == .live ? .live : .failed("Your list could not be opened. Check your connection and try again.") }
    }
    func adopt(_ feed: RemoteFeed) {
        weights = feed.weights; back = feed.back; accounts = feed.accounts; topics = sample.topics + feed.custom.filter { !sample.topics.contains($0) }
        suggestions = feed.suggestions.filter { ($0.s ?? "").isEmpty }; past = []; phase = .live; refresh()
    }
    func signOut() async { await backend.signOut(); show(sample); phase = .sample }
    private func show(_ s: Sample) { accounts = s.accounts; weights = s.weights; topics = s.topics; back = false; past = []; platform = nil; suggestions = Self.examples; refresh() }

    // MARK: Reading

    var tally: Tally { view.tally }
    var following: [Account] { view.following }
    var offTopic: [Account] { view.offTopic }
    /// What still needs a decision: off-topic first, then the unclear ones.
    var pending: [Account] { view.pending }
    var queue: [Account] { view.queue }
    var kept: [Account] { view.kept }
    var groups: [(name: String, list: [Account])] { view.groups }
    func judge(_ a: Account) -> Judgement { view.judged[a.id] ?? Rules.judge(a, weights, back: back) }
    func account(_ id: String) -> Account? { place[id].map { accounts[$0] } }
    /// Accounts still in the feed, so queued ones leave their bubble. Off-topic ones come first.
    func members(of group: String) -> [Account] { view.groups.first { $0.name == group }?.list ?? [] }

    /// The bubble an account belongs to.
    func group(_ a: Account) -> String {
        a.k == "person" ? "People" : (a.c ?? 0) == 0 ? "Not read" : (a.c ?? 0) < 2 || a.topics.isEmpty ? "Unclear" : a.topics[0]
    }

    private func refresh() {
        var v = Snapshot(); place = Dictionary(accounts.enumerated().map { ($1.id, $0) }, uniquingKeysWith: { a, _ in a })
        v.following = accounts.filter { $0.f == 1 && (platform == nil || $0.p == platform!.rawValue) }
        var unclear: [Account] = [], piles: [String: [Account]] = [:]
        for a in v.following {
            let j = Rules.judge(a, weights, back: back); v.judged[a.id] = j
            if a.decision == "queue" { v.queue.append(a) }
            if a.pr == 1 || a.decision == "keep" { v.kept.append(a) }
            if a.pr != 1 && !["keep", "queue", "done"].contains(a.decision) { if j.verdict == .off { v.offTopic.append(a) } else if j.verdict == .unsure { unclear.append(a) } }
            if !["queue", "done"].contains(a.decision) { if j.verdict == .off { piles[group(a), default: []].insert(a, at: 0) } else { piles[group(a), default: []].append(a) } }
        }
        v.pending = v.offTopic + unclear
        v.groups = piles.map { (name: $0.key, list: $0.value) }.sorted { ($0.list.count, $1.name) > ($1.list.count, $0.name) }
        v.tally = Tally(v.following, weights, back: back); view = v
    }

    // MARK: Importing. Changes stay on this iPhone, in memory only.

    func plan(_ r: ListReader.Found, _ p: Platform, complete: Bool) -> ListReader.Change { ListReader.apply(r, to: isReal ? accounts : [], p, complete: complete).change }
    func bring(_ r: ListReader.Found, _ p: Platform, complete: Bool) {
        accounts = ListReader.apply(r, to: isReal ? accounts : [], p, complete: complete).accounts
        if !isReal { phase = .imported; suggestions = [] }
        past = []; platform = nil; refresh()
    }

    // MARK: Discovering

    /// The topics set to More, with the ones followed least first.
    var wanted: [(name: String, count: Int)] {
        let l = view.following.filter { !["queue", "done"].contains($0.decision) }
        return topics.filter { (weights[$0] ?? 0) > 0 }.map { t in (name: t, count: l.count { $0.topics.contains(t) }) }.sorted { ($0.count, $0.name) < ($1.count, $1.name) }
    }
    var fansWhoFit: [Account] { accounts.filter { $0.b == 1 && $0.f != 1 && Rules.judge($0, weights).verdict == .fits } }
    func dismiss(_ s: Suggestion) { suggestions.removeAll { $0.id == s.id } }

    /// Asks the AI for accounts. Returns what to tell the person.
    func find(_ topic: String, _ p: Platform) async -> String {
        guard isLive else { return "Sign in to find real accounts." }
        let old = suggestions.filter { $0.p == p.rawValue && $0.t?.first == topic }.suffix(40).map(\.h)
        do {
            let new = try await backend.suggest(topic, p, less: topics.filter { (weights[$0] ?? 0) < 0 }, old: old, topics: topics)
            var seen = Set(suggestions.map(\.id) + accounts.filter { $0.f == 1 }.map(\.id)), n = 0
            for var s in new { guard let h = ListReader.handle(s.h, p) else { continue }; s.p = p.rawValue; s.h = h; s.t = [topic]; s.s = nil; if seen.insert(s.id).inserted { suggestions.insert(s, at: 0); n += 1 } }
            return n > 0 ? "\(n) found. The AI can be wrong, so open each one before you follow." : "Nothing new for that. Try another topic or platform."
        } catch BackendError.limit { return "That is the AI’s limit for today. It starts again at \(Self.nextDay.formatted(date: .omitted, time: .shortened))." }
        catch BackendError.busy { return "The free AI is busy. Try again in a minute." }
        catch { return "The AI could not be reached. Try again." }
    }
    /// The AI allowance starts again at midnight UTC.
    private static var nextDay: Date { var c = Calendar(identifier: .gregorian); c.timeZone = .gmt; return c.startOfDay(for: .now.addingTimeInterval(86_400)) }
    /// Invented, like the sample accounts.
    nonisolated static let examples: [Suggestion] = [("AI", "ig", "tiny.model.lab", "Tiny Model Lab", "Small language models, shown step by step"), ("AI", "x", "prompt_ledger", "Prompt Ledger", "What worked, what failed, and why"), ("Technology", "tt", "fix.it.farida", "Fix It Farida", "Phone and laptop repairs in Swahili"), ("Technology", "ig", "cable.cupboard", "Cable Cupboard", "Old hardware, explained"), ("Books", "th", "ferry.reads", "Ferry Reads", "Short novels for short trips"), ("Data & analytics", "x", "honest_axis", "Honest Axis", "Charts redrawn without the tricks"), ("Football", "tt", "tanga.touchline", "Tanga Touchline", "Local match days, pitch side")]
        .map { Suggestion(p: $0.1, h: $0.2, n: $0.3, y: $0.4, t: [$0.0]) }

    // MARK: Deciding

    func decide(_ id: String, _ what: Decision) {
        change(id) { a in
            switch what {
            case .queue: a.d = "queue"; a.pr = nil
            case .keep: a.d = "keep"
            case .protect: a.pr = 1; a.d = ""
            case .done: a.d = "done"
            case .clear: a.d = ""; a.pr = nil
            }
        }
    }
    /// A correction is the person's own, so it always counts as confirmed.
    func correct(_ id: String, topics: [String]) { change(id) { $0.t = Array(topics.prefix(3)); $0.m = 1; $0.c = 3; $0.k = "public" } }

    private func change(_ id: String, _ edit: (inout Account) -> Void) {
        guard let i = place[id] else { return }
        past.append(accounts[i]); edit(&accounts[i]); refresh()
    }
    @discardableResult func undo() -> String? {
        guard let old = past.popLast(), let i = place[old.id] else { return nil }
        accounts[i] = old; refresh(); return old.id
    }

    #if DEBUG
    /// About as many invented accounts as a real list, for screenshots and speed checks.
    func showBigSample() {
        let base = sample.accounts, list = (0..<1980).map { i in var a = base[i % base.count]; a.p = "ig"; a.h += ".\(i)"; if i % 3 == 0 { a.k = "person"; a.t = [] }; return a }
        adopt(RemoteFeed(accounts: list, weights: sample.weights, custom: [], back: false))
    }
    #endif
}
