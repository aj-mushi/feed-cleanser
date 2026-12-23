import UIKit
import XCTest
@testable import FeedCleanser

/// Expected answers come from the web app's own reader. See ios/Tools/fixtures.mjs.
final class ImportTests: XCTestCase {
    struct Out: Decodable { var fol, fans: [[String]]; var hasFol, hasFans: Bool; var skipped, dupes: Int }
    struct Text: Decodable { var name, text, p: String; var out: Out?; var error: String? }
    struct Zip: Decodable { var p, b64: String; var out: Out?; var error: String? }
    struct Plan: Decodable { var added, confirmed, reopened, left, same: Int }
    enum Cell: Decodable, Hashable { case s(String), i(Int); init(from d: Decoder) throws { let c = try d.singleValueContainer(); if let i = try? c.decode(Int.self) { self = .i(i) } else { self = .s(try c.decode(String.self)) } } }
    struct Joined: Decodable { var fol, fans: [String]?; var complete: Bool; var plan: Plan; var after: [[Cell]] }
    struct File: Decodable { var texts: [Text]; var zips: [Zip]; var start: [Account]; var lists: [Joined] }
    static let file = try! JSONDecoder().decode(File.self, from: Data(contentsOf: Bundle(for: ImportTests.self).url(forResource: "imports", withExtension: "json")!))

    private func same(_ made: () throws -> ListReader.Found, _ out: Out?, _ name: String) {
        guard let out else { XCTAssertThrowsError(try made(), name) { XCTAssertTrue($0 is ReadError, name) }; return }
        do {
            let r = try made(); XCTAssertEqual(Set(r.fol.map { [$0.h, $0.n] }), Set(out.fol), name); XCTAssertEqual(Set(r.fans.map { [$0.h, $0.n] }), Set(out.fans), name)
            XCTAssertEqual([r.hasFol, r.hasFans], [out.hasFol, out.hasFans], name); XCTAssertEqual([r.skipped, r.dupes], [out.skipped, out.dupes], name)
        } catch { XCTFail("\(name): \(error)") }
    }
    func testEveryFileReadsLikeTheWebApp() {
        for t in Self.file.texts { let p = Platform(rawValue: t.p)!; same({ ListReader.merge([try ListReader.read(name: t.name, text: t.text, p)]) }, t.out, t.name) }
        for (i, z) in Self.file.zips.enumerated() { same({ ListReader.merge(try ListReader.zip(Data(base64Encoded: z.b64)!, Platform(rawValue: z.p)!)) }, z.out, "zip \(i) \(z.p)") }
        XCTAssertEqual([Self.file.texts.count, Self.file.zips.count], [9, 6])
    }
    func testDamagedZipsNeverCrash() {
        let good = Data(base64Encoded: Self.file.zips[0].b64)!
        for n in stride(from: 0, to: good.count, by: 7) { _ = try? ListReader.zip(good.prefix(n), .ig); var d = good; d[n] ^= 0xFF; _ = try? ListReader.zip(d, .ig) }
    }
    func testJoiningMatchesTheWebApp() {
        for l in Self.file.lists {
            let rows = { (x: [String]?, n: String) in (x ?? []).map { ListReader.Row(h: $0, n: n.isEmpty ? "" : n + $0) } }
            let r = ListReader.Found(fol: rows(l.fol, "N "), fans: rows(l.fans, ""), hasFol: l.fol != nil, hasFans: l.fans != nil)
            let (after, c) = ListReader.apply(r, to: Self.file.start, .ig, complete: l.complete)
            XCTAssertEqual([c.added, c.confirmed, c.reopened, c.left, c.same], [l.plan.added, l.plan.confirmed, l.plan.reopened, l.plan.left, l.plan.same])
            XCTAssertEqual(Set(after.map { [Cell.s($0.p + ":" + $0.h), .i($0.f ?? 0), .i($0.b ?? 0), .s($0.decision)] }), Set(l.after))
        }
    }
    @MainActor func testImportingReplacesTheSampleOnly() {
        let s = FeedStore(); s.bring(.init(fol: [.init(h: "mine", n: "")], hasFol: true), .ig, complete: true)
        XCTAssertEqual(s.accounts.map(\.id), ["ig:mine"]); XCTAssertEqual(s.phase, .imported); XCTAssertFalse(s.tally.enough); XCTAssertTrue(s.suggestions.isEmpty)
        s.bring(.init(fol: [.init(h: "more", n: "")], hasFol: true), .x, complete: true); XCTAssertEqual(s.accounts.count, 2)
    }
    /// A drawn Following list, in light and dark, read by Apple's text reader.
    @MainActor func testScreenshots() async throws {
        let names = ["kickoff.daily", "page.ninety", "coastal_derby", "vinyl.at.dusk", "pilau.lab", "slow.travel.log", "desk.setup.ea", "gym.logbook"]
        for (p, dark) in [(Platform.ig, false), (.ig, true), (.x, false)] {
            let size = CGSize(width: 393, height: 852), f = UIGraphicsImageRendererFormat(); f.scale = 3
            let png = UIGraphicsImageRenderer(size: size, format: f).pngData { c in
                (dark ? UIColor.black : .white).setFill(); c.fill(CGRect(origin: .zero, size: size)); let ink = dark ? UIColor.white : .black
                func put(_ t: String, _ x: CGFloat, _ y: CGFloat, _ s: CGFloat, _ w: UIFont.Weight, _ col: UIColor) { (t as NSString).draw(at: .init(x: x, y: y), withAttributes: [.font: UIFont.systemFont(ofSize: s, weight: w), .foregroundColor: col]) }
                put("Following", 150, 60, 17, .semibold, ink)
                for (i, n) in names.enumerated() {
                    let y = 120 + CGFloat(i) * 72; UIColor.systemPurple.setFill(); c.cgContext.fillEllipse(in: .init(x: 16, y: y, width: 52, height: 52)); let h = p == .x ? "@" + n.replacingOccurrences(of: ".", with: "_").prefix(15) : n
                    put(p == .x ? "Display Name" : h, 82, y + 6, 15, .semibold, ink); put(p == .x ? h : "Display Name", 82, y + 27, 14, .regular, .gray); put("Following", 300, y + 16, 14, .semibold, ink)
                }
            }
            let got = Set(try await ShotReader.handles(in: png, p)), want = names.map { p == .x ? String($0.replacingOccurrences(of: ".", with: "_").prefix(15)) : $0 }, hit = want.filter(got.contains).count
            print("SPEED screenshots \(p.name)\(dark ? " dark" : ""): \(hit) of \(want.count) right, \(got.count - hit) wrong"); XCTAssertGreaterThanOrEqual(hit, 7, "\(got)"); XCTAssertLessThanOrEqual(got.count - hit, 1, "\(got)")
        }
    }
}
