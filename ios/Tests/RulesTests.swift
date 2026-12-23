import XCTest
@testable import FeedCleanser

/// Expected answers come from the web app's own code. See ios/Tools/fixtures.mjs.
final class RulesTests: XCTestCase {
    struct Case: Decodable { var a: Account; var back: Bool; var v: String; var why: String; var up: [String]; var down: [String]; var evidence: String; var bulk: Bool }
    struct Numbers: Decodable { var fits, kept, off, unsure, neutral, person, unread, gone, queue, pool, read: Int; var enough: Bool; var score: Int? }
    struct Total: Decodable { var list: [Account]; var n: Numbers }
    struct File: Decodable { var weights: [String: Int]; var cases: [Case]; var tallies: [Total] }
    static let file: File = {
        let url = Bundle(for: RulesTests.self).url(forResource: "parity", withExtension: "json")!
        return try! JSONDecoder().decode(File.self, from: Data(contentsOf: url))
    }()

    func testEveryVerdictMatchesTheWebApp() {
        XCTAssertGreaterThan(Self.file.cases.count, 600)
        for c in Self.file.cases {
            let j = Rules.judge(c.a, Self.file.weights, back: c.back)
            XCTAssertEqual([j.verdict.rawValue, j.why, Rules.evidence(c.a).rawValue], [c.v, c.why, c.evidence], "\(c.a) back \(c.back)")
            XCTAssertEqual([j.up, j.down], [c.up, c.down]); XCTAssertEqual(Rules.canBulk(c.a, Self.file.weights, back: c.back), c.bulk, "\(c.a)")
        }
    }
    func testEveryTotalMatchesTheWebApp() {
        for t in Self.file.tallies {
            let n = Tally(t.list, Self.file.weights)
            XCTAssertEqual([n[.fits], n[.kept], n[.off], n[.unsure], n[.neutral], n[.person], n[.unread], n[.gone], n.queued, n.pool, n.read], [t.n.fits, t.n.kept, t.n.off, t.n.unsure, t.n.neutral, t.n.person, t.n.unread, t.n.gone, t.n.queue, t.n.pool, t.n.read])
            XCTAssertEqual(n.score, t.n.score); XCTAssertEqual(n.enough, t.n.enough)
        }
    }
    @MainActor func testDecisionsAndUndo() {
        let s = FeedStore(); XCTAssertEqual([s.offTopic.count, s.queue.count, s.tally.score], [11, 0, 45])
        let id = s.offTopic[0].id
        s.decide(id, .queue); XCTAssertEqual([s.offTopic.count, s.queue.count], [10, 1])
        s.undo(); XCTAssertEqual([s.offTopic.count, s.queue.count], [11, 0])
        s.decide(id, .protect); XCTAssertFalse(s.pending.contains { $0.id == id }); XCTAssertEqual(s.kept.map(\.id), [id])
        s.undo(); s.correct(id, topics: ["AI"]); XCTAssertEqual(s.judge(s.account(id)!).verdict, .fits); XCTAssertEqual(Rules.evidence(s.account(id)!), .you)
        s.platform = .tt; XCTAssertTrue(s.pending.allSatisfy { $0.p == "tt" })
    }
    @MainActor func testBubblesFillTheScreenWithoutOverlapping() {
        for accounts in [60.0, 6000] {
            for size in [CGSize(width: 393, height: 640), CGSize(width: 375, height: 520), CGSize(width: 440, height: 740)] {
                let counts = [8.0, 7, 6, 5, 5, 4, 4, 4, 3, 3, 3, 3, 3].map { $0 * accounts / 60 }
                let nodes = [BubbleNode(id: "clean", title: "Clean", count: nil, kind: .action, weight: 0)] + counts.enumerated().map { BubbleNode(id: "\($0)", title: "", count: Int($1), kind: $0 < 3 ? .off : .fits, weight: $1) }
                let e = BubbleEngine(), b = e.frame(at: .now, nodes: nodes, in: size, floor: 83, calm: true)
                XCTAssertEqual(b.count, 14)
                for i in b.indices { XCTAssertLessThanOrEqual(b[i].at.y, size.height - 83); for j in b.indices where j > i { XCTAssertGreaterThan(hypot(b[i].at.x - b[j].at.x, b[i].at.y - b[j].at.y) - b[i].radius - b[j].radius, -7, "\(size) \(i) \(j)") } }
                // The same bubbles in motion stay on screen and settle down again after a hard throw.
                let live = BubbleEngine(); var t = Date.now
                for k in 0..<600 { t += 1 / 60; if k == 60 { live.grab("1", .init(x: 20, y: 20)) }; if k == 80 { live.drop("1", .init(width: 4000, height: 4000)) }; _ = live.frame(at: t, nodes: nodes, in: size, floor: 83, calm: false) }
                // However the bubbles are thrown about, Clean finds its way back to the middle.
                live.grab("clean", .init(x: 10, y: 40)); for _ in 0..<60 { t += 1 / 60; _ = live.frame(at: t, nodes: nodes, in: size, floor: 83, calm: false) }
                live.drop("clean", .init(width: -2000, height: 0)); for _ in 0..<420 { t += 1 / 60; _ = live.frame(at: t, nodes: nodes, in: size, floor: 83, calm: false) }
                let c = live.bubbles.first { $0.id == "clean" }!; XCTAssertLessThan(hypot(c.at.x - live.home.x, c.at.y - live.home.y), 60, "\(size)")
                for x in live.bubbles { XCTAssertTrue((0...size.width).contains(x.at.x) && (0...size.height).contains(x.at.y)); XCTAssertLessThan(hypot(x.velocity.dx, x.velocity.dy), 60); XCTAssertEqual(x.scale, 1, accuracy: 0.02) }
            }
        }
    }
}
