import SwiftUI

enum Decision { case queue, keep, protect, done, clear }

/// Everything on screen comes from here. This version holds the invented sample accounts only: nothing is saved or sent.
@MainActor @Observable
final class FeedStore {
    private(set) var accounts: [Account]
    private(set) var weights: [String: Int]
    let topics: [String]
    var platform: Platform?
    private var past: [Account] = []

    struct Sample: Decodable { var topics: [String]; var weights: [String: Int]; var accounts: [Account] }

    init(_ sample: Sample = FeedStore.bundled()) { topics = sample.topics; weights = sample.weights; accounts = sample.accounts }

    nonisolated static func bundled() -> Sample {
        guard let url = Bundle.main.url(forResource: "sample", withExtension: "json"), let data = try? Data(contentsOf: url),
              let sample = try? JSONDecoder().decode(Sample.self, from: data) else { fatalError("sample.json is missing from the app") }
        return sample
    }

    var following: [Account] { accounts.filter { $0.f == 1 && (platform == nil || $0.p == platform!.rawValue) } }
    var tally: Tally { Tally(following, weights) }
    func judge(_ a: Account) -> Judgement { Rules.judge(a, weights) }
    func account(_ id: String) -> Account? { accounts.first { $0.id == id } }

    private var open: [Account] { following.filter { $0.pr != 1 && !["keep", "queue", "done"].contains($0.decision) } }
    var offTopic: [Account] { open.filter { judge($0).verdict == .off } }
    /// What still needs a decision: off-topic first, then the unclear ones.
    var pending: [Account] { offTopic + open.filter { judge($0).verdict == .unsure } }
    var queue: [Account] { following.filter { $0.decision == "queue" } }
    var kept: [Account] { following.filter { $0.pr == 1 || $0.decision == "keep" } }

    /// The bubble an account belongs to.
    func group(_ a: Account) -> String {
        a.k == "person" ? "People" : (a.c ?? 0) == 0 ? "Not read" : (a.c ?? 0) < 2 || a.topics.isEmpty ? "Unclear" : a.topics[0]
    }
    /// Accounts still in the feed, so queued ones leave their bubble.
    func members(of group: String) -> [Account] { following.filter { !["queue", "done"].contains($0.decision) && self.group($0) == group } }
    var groups: [(name: String, list: [Account])] {
        Dictionary(grouping: following.filter { !["queue", "done"].contains($0.decision) }, by: group)
            .map { (name: $0.key, list: $0.value) }.sorted { ($0.list.count, $1.name) > ($1.list.count, $0.name) }
    }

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
        guard let i = accounts.firstIndex(where: { $0.id == id }) else { return }
        past.append(accounts[i]); edit(&accounts[i])
    }
    var canUndo: Bool { !past.isEmpty }
    @discardableResult func undo() -> String? {
        guard let old = past.popLast(), let i = accounts.firstIndex(where: { $0.id == old.id }) else { return nil }
        accounts[i] = old; return old.id
    }
}
