import SwiftUI

enum Decision { case queue, keep, protect, done, clear }

/// Everything on screen comes from here: the invented sample, or the person's own list after signing in.
/// After signing in, each change is saved to the same list the web app uses. The sample is never saved.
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
    enum Saving { case saved, busy, waiting }
    private(set) var saving = Saving.saved
    /// How far the AI has read, while it is reading.
    private(set) var reading: (done: Int, total: Int)?
    @ObservationIgnored private var known: [String: Account] = [:]
    @ObservationIgnored private var unsaved = Set<String>()
    @ObservationIgnored private var saver: Task<Void, Never>?
    @ObservationIgnored private var reader: Task<String, Never>?
    @ObservationIgnored let outbox: Outbox
    @ObservationIgnored let backend: Backend
    @ObservationIgnored private let sample: Sample

    struct Sample: Decodable { var topics: [String]; var weights: [String: Int]; var accounts: [Account] }

    /// Worked out once after each change, so a list of thousands stays quick.
    struct Snapshot {
        var following: [Account] = [], judged: [String: Judgement] = [:], tally = Tally([], [:])
        var offTopic: [Account] = [], pending: [Account] = [], queue: [Account] = [], kept: [Account] = []
        var groups: [(name: String, list: [Account])] = []
    }

    init(_ sample: Sample = FeedStore.bundled(), backend: Backend? = nil, outbox: Outbox = .standard) {
        self.outbox = outbox; self.sample = sample; topics = sample.topics; weights = sample.weights; accounts = sample.accounts; self.backend = backend ?? Backend(); refresh()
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
        do {
            // Changes made while offline go first, so the list that comes back already has them.
            let left = outbox.load(email); if !left.isEmpty { try await backend.save(left); outbox.keep(email, []) }
            adopt(try await backend.load())
        }
        catch BackendError.signedOut { show(sample); phase = .failed("You were signed out. Sign in again.") }
        catch { phase = before == .live ? .live : .failed("Your list could not be opened. Check your connection and try again.") }
    }
    func adopt(_ feed: RemoteFeed) {
        weights = feed.isNew ? sample.weights : feed.weights; back = feed.back; accounts = feed.accounts; topics = sample.topics + feed.custom.filter { !sample.topics.contains($0) }
        suggestions = feed.suggestions.filter { ($0.s ?? "").isEmpty }; past = []; phase = .live; known = Dictionary(accounts.map { ($0.id, $0) }, uniquingKeysWith: { a, _ in a }); unsaved = []; saving = .saved; refresh()
    }
    func signOut() async { reader?.cancel(); await flush(); saver?.cancel(); await backend.signOut(); known = [:]; unsaved = []; show(sample); phase = .sample }
    private func show(_ s: Sample) { accounts = s.accounts; weights = s.weights; topics = s.topics; back = false; past = []; platform = nil; suggestions = Self.examples; refresh() }

    // MARK: Saving

    private func edits() -> [RowEdit] { unsaved.compactMap { id in RowEdit(from: known[id], to: account(id)) } }
    private func mark(_ ids: some Sequence<String>) {
        guard isLive, backend.login != nil else { return }
        unsaved.formUnion(ids); guard !unsaved.isEmpty else { return }
        saving = .busy; outbox.keep(email, edits())
        guard !sending else { return } // What is on its way finishes first, then the rest follows.
        saver?.cancel(); saver = Task { try? await Task.sleep(for: .milliseconds(600)); if !Task.isCancelled { await flush() } }
    }
    /// Sends what changed. Whatever does not get through stays in the outbox and is tried again.
    func flush() async {
        guard isLive, !unsaved.isEmpty, !sending else { return }
        sending = true; let ids = unsaved, now = Dictionary(uniqueKeysWithValues: ids.map { ($0, account($0)) }), list = edits(); unsaved = []
        do { try await backend.save(list); for (id, a) in now { known[id] = a } }
        catch { unsaved.formUnion(ids) }
        sending = false; outbox.keep(email, edits())
        if unsaved.isEmpty { saving = .saved } else {
            let failed = !unsaved.isDisjoint(with: ids); saving = failed ? .waiting : .busy
            saver = Task { try? await Task.sleep(for: .seconds(failed ? 8 : 0.4)); if !Task.isCancelled { await flush() } }
        }
    }
    @ObservationIgnored private var sending = false

    // MARK: Reading with the AI

    var unread: [Account] { isLive ? accounts.filter { $0.f == 1 && ($0.c ?? 0) == 0 && $0.k != "person" && $0.decision != "done" } : [] }
    func stopReading() { reader?.cancel() }
    /// Reads every unread account, 25 at a time, saving as it goes. Returns what to tell the person.
    func readAll() async -> String {
        let list = unread; guard reading == nil, !list.isEmpty else { return "" }
        reading = (0, list.count); defer { reading = nil }
        let job = Task { () -> String in
            for from in stride(from: 0, to: list.count, by: 25) {
                let rows = Array(list[from ..< min(list.count, from + 25)])
                do { learn(rows, try await backend.read(rows, topics: topics)); try Task.checkCancellation(); reading?.done = from + rows.count }
                catch BackendError.limit { return "That is today’s AI allowance. What was read is saved." }
                catch BackendError.busy { return "The free AI is busy. What was read is saved, so try again later." }
                catch is CancellationError { return "Stopped. What was read is saved." }
                catch { return Task.isCancelled ? "Stopped. What was read is saved." : "The AI could not be reached. What was read is saved." }
            }
            return "\(list.count.formatted()) read"
        }
        reader = job; return await job.value
    }
    /// Never overrides a topic or a person the owner set, or an official account.
    private func learn(_ rows: [Account], _ said: [Backend.Said]) {
        var ids: [String] = []
        for o in said {
            guard rows.indices.contains(o.i), let i = place[rows[o.i].id], accounts[i].s != "dir" else { continue }
            var a = accounts[i]
            if a.m != 1 && a.km != 1 { a.k = o.k == "person" ? "person" : "public" }
            if a.m != 1 { a.t = a.k == "person" ? [] : Array((o.t ?? []).filter(topics.contains).prefix(3)); a.c = o.c.flatMap { (1...3).contains($0) ? $0 : nil } ?? 1 }
            let open = a.k == "public"
            if (o.known ?? 0) == 0 { a.g = open && ["f", "m", "o"].contains(o.g) ? o.g : ""; a.r = open && o.r?.wholeMatch(of: /[A-Z]{2}/) != nil ? o.r : "" }
            a.y = open ? String((o.y ?? "").prefix(120)) : ""; if open && (a.n ?? "").isEmpty { a.n = String((o.n ?? "").prefix(80)) }
            accounts[i] = a; ids.append(a.id)
        }
        refresh(); mark(ids)
    }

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

    // MARK: Importing. Signed in, it is saved. Otherwise it stays on this iPhone, in memory only.

    func plan(_ r: ListReader.Found, _ p: Platform, complete: Bool) -> ListReader.Change { ListReader.apply(r, to: isReal ? accounts : [], p, complete: complete).change }
    /// Signed in, a restore point is saved first, and without one nothing is imported. Returns what went wrong.
    func save(_ r: ListReader.Found, _ p: Platform, complete: Bool) async -> String? {
        guard isLive, backend.login != nil else { bring(r, p, complete: complete); return nil }
        do {
            await flush(); try await backend.keepPoint("Before an import")
            let w = weights, own = topics.filter { !sample.topics.contains($0) }
            try await backend.change("me") { me in me["demo"] = false; if me["taste"] == nil { me["taste"] = ["w": w, "custom": own] } }
        } catch { return "A restore point could not be saved, so nothing was imported. Check your connection." }
        bring(r, p, complete: complete); return nil
    }
    func bring(_ r: ListReader.Found, _ p: Platform, complete: Bool) {
        let before = Set(accounts.map(\.id)); accounts = ListReader.apply(r, to: isReal ? accounts : [], p, complete: complete).accounts
        if !isReal { phase = .imported; suggestions = [] }
        past = []; platform = nil; refresh()
        if isLive { let all = before.union(accounts.map(\.id)); mark(all.filter { known[$0] != account($0) }) }
    }

    // MARK: Discovering

    /// The topics set to More, with the ones followed least first.
    var wanted: [(name: String, count: Int)] {
        let l = view.following.filter { !["queue", "done"].contains($0.decision) }
        return topics.filter { (weights[$0] ?? 0) > 0 }.map { t in (name: t, count: l.count { $0.topics.contains(t) }) }.sorted { ($0.count, $0.name) < ($1.count, $1.name) }
    }
    var fansWhoFit: [Account] { accounts.filter { $0.b == 1 && $0.f != 1 && Rules.judge($0, weights).verdict == .fits } }
    func dismiss(_ s: Suggestion) {
        suggestions.removeAll { $0.id == s.id }
        note { list in for i in list.indices where list[i]["p"] as? String == s.p && (list[i]["h"] as? String)?.lowercased() == s.h.lowercased() { list[i]["s"] = "no" } }
    }
    /// Saves a change to the suggestions, which live beside the topics.
    private func note(_ edit: @escaping @MainActor (inout [[String: Any]]) -> Void) {
        guard isLive, backend.login != nil else { return }
        let last = noting; noting = Task { await last?.value; try? await backend.change("me") { me in var l = me["sugs"] as? [[String: Any]] ?? []; edit(&l); me["sugs"] = Array(l.suffix(120)) } }
    }
    @ObservationIgnored private(set) var noting: Task<Void, Never>?

    /// Asks the AI for accounts. Returns what to tell the person.
    func find(_ topic: String, _ p: Platform) async -> String {
        guard isLive else { return "Sign in to find real accounts." }
        let old = suggestions.filter { $0.p == p.rawValue && $0.t?.first == topic }.suffix(40).map(\.h)
        do {
            let new = try await backend.suggest(topic, p, less: topics.filter { (weights[$0] ?? 0) < 0 }, old: old, topics: topics)
            var seen = Set(suggestions.map(\.id) + accounts.filter { $0.f == 1 }.map(\.id)), n = 0
            for var s in new { guard let h = ListReader.handle(s.h, p) else { continue }; s.p = p.rawValue; s.h = h; s.t = [topic]; s.s = nil; if seen.insert(s.id).inserted { suggestions.insert(s, at: 0); n += 1 } }
            let fresh = suggestions.prefix(n).reversed().map { ["p": $0.p, "h": $0.h, "n": $0.n ?? $0.h, "y": $0.y ?? "", "t": $0.t ?? [], "u": "", "at": Backend.now] as [String: Any] }; if n > 0 { note { $0 += fresh } }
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
    func correct(_ id: String, topics: [String]) { change(id) { $0.t = Array(topics.prefix(3)); $0.m = 1; $0.c = topics.isEmpty ? 1 : 3; $0.k = "public"; $0.s = nil } }

    private func change(_ id: String, _ edit: (inout Account) -> Void) {
        guard let i = place[id] else { return }
        past.append(accounts[i]); edit(&accounts[i]); refresh(); mark([id])
    }
    @discardableResult func undo() -> String? {
        guard let old = past.popLast(), let i = place[old.id] else { return nil }
        accounts[i] = old; refresh(); mark([old.id]); return old.id
    }

    #if DEBUG
    /// About as many invented accounts as a real list, for screenshots and speed checks.
    func showBigSample() {
        let base = sample.accounts, list = (0..<1980).map { i in var a = base[i % base.count]; a.p = "ig"; a.h += ".\(i)"; if i % 3 == 0 { a.k = "person"; a.t = [] }; return a }
        adopt(RemoteFeed(accounts: list, weights: sample.weights, custom: [], back: false))
    }
    #endif
}
