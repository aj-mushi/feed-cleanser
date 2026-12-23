import XCTest
@testable import FeedCleanser

/// Saving, against a stand-in for the database that refuses a write when the block has changed. No real account is used.
final class SavingTests: XCTestCase {
    final class Cloud: URLProtocol {
        nonisolated(unsafe) static var docs: [String: (body: [String: Any], stamp: Int)] = [:], writes: [String] = [], asked: [[String: Any]] = [], down = false, meddle: (() -> Void)?, ai: ([String: Any]) -> (Int, Any) = { _ in (200, ["data": []]) }
        override class func canInit(with r: URLRequest) -> Bool { true }
        override class func canonicalRequest(for r: URLRequest) -> URLRequest { r }
        override func stopLoading() {}
        override func startLoading() {
            var data = Data(); if let s = request.httpBodyStream { s.open(); var b = [UInt8](repeating: 0, count: 65536); while case let n = s.read(&b, maxLength: 65536), n > 0 { data.append(contentsOf: b[0..<n]) }; s.close() }
            if Self.down { client?.urlProtocol(self, didFailWithError: URLError(.notConnectedToInternet)); return }
            let (code, out) = Self.answer(request, (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] ?? [:])
            client?.urlProtocol(self, didReceive: HTTPURLResponse(url: request.url!, statusCode: code, httpVersion: nil, headerFields: nil)!, cacheStoragePolicy: .notAllowed)
            client?.urlProtocol(self, didLoad: try! JSONSerialization.data(withJSONObject: out)); client?.urlProtocolDidFinishLoading(self)
        }
        static func time(_ n: Int) -> String { "2026-12-23T10:00:00.\(100_000 + n)+00:00" }
        static func put(_ path: String, _ body: [String: Any]) { docs[path] = (body, (docs[path]?.stamp ?? 0) + 1) }
        static func answer(_ r: URLRequest, _ body: [String: Any]) -> (Int, Any) {
            if r.url!.path().contains("functions") { asked.append(body); return ai(body["args"] as! [String: Any]) }
            // Reads the address the way a server does, where a bare plus sign is a space.
            var q: [String: String] = [:]; for part in (r.url!.query(percentEncoded: true) ?? "").split(separator: "&") { let p = part.split(separator: "=", maxSplits: 1).map { String($0).replacingOccurrences(of: "+", with: " ").removingPercentEncoding! }; q[p[0]] = p.count > 1 ? p[1] : "" }
            let one = q["path"].flatMap { $0.hasPrefix("eq.") ? String($0.dropFirst(3)) : nil }
            switch r.httpMethod {
            case "GET":
                if let one { let out = docs[one].map { [["body": $0.body, "updated_at": time($0.stamp)] as [String: Any]] } ?? []; let m = meddle; meddle = nil; m?(); return (200, out) }
                return (200, docs.filter { !$0.key.hasPrefix("vault") }.map { ["path": $0.key, "body": $0.value.body] })
            case "PATCH": guard let one, let d = docs[one], q["updated_at"] == "eq." + time(d.stamp) else { return (200, []) }; put(one, body["body"] as! [String: Any]); writes.append(one); return (200, [["path": one]])
            case "POST": let path = body["path"] as! String; guard body["user_id"] as? String == "me-1" else { return (403, [:]) }; if docs[path] != nil { return (200, []) }; put(path, body["body"] as! [String: Any]); writes.append(path); return (201, [["path": path]])
            default: if let one { docs[one] = nil }; return (204, [])
            }
        }
        static func row(_ id: String) -> [String: Any]? { (docs[Backend.block(id)]?.body["rows"] as? [[String: Any]])?.first { "\($0["p"]!):\($0["h"]!)".lowercased() == id } }
        static func fill(_ rows: [[String: Any]]) { docs = [:]; writes = []; asked = []; down = false; meddle = nil; put("me", ["demo": false, "taste": ["w": ["AI": 1, "Gossip": -1], "custom": [], "run": ["ids": ["x"]]], "sugs": [["p": "ig", "h": "tip", "n": "Tip", "t": ["AI"], "at": 1]], "points": [], "later": "unknown"]); for r in rows { let k = Backend.block("\(r["p"]!):\(r["h"]!)".lowercased()); put(k, ["rows": (docs[k]?.body["rows"] as? [[String: Any]] ?? []) + [r]]) } }
    }
    final class Memory: LoginVault { var kept: Login?; init(_ l: Login?) { kept = l }; func load() -> Login? { kept }; func save(_ l: Login?) { kept = l } }
    static let rows: [[String: Any]] = [["p": "ig", "h": "One", "f": 1, "b": 0, "c": 3, "k": "public", "t": ["AI"], "at": 5, "g": "m", "r": "TZ", "y": "Plays", "future": ["kept": true]], ["p": "ig", "h": "two", "f": 1, "c": 3, "k": "public", "t": ["Gossip"], "at": 6], ["p": "ig", "h": "new.a", "f": 1, "at": 7], ["p": "x", "h": "new_b", "f": 1, "at": 8]]
    private let file = URL.temporaryDirectory.appending(path: "outbox-\(UUID().uuidString)/unsaved.json")
    @MainActor private func open() async -> FeedStore {
        let c = URLSessionConfiguration.ephemeral; c.protocolClasses = [Cloud.self]
        let access = "h." + Data(#"{"sub":"me-1"}"#.utf8).base64EncodedString().replacingOccurrences(of: "=", with: "") + ".s"
        let s = FeedStore(backend: Backend(session: URLSession(configuration: c), vault: Memory(Login(access: access, refresh: "r", expires: .now + 9000, email: "sample@example.com", name: "Sample"))), outbox: Outbox(file: file))
        await s.open(); return s
    }

    /// The numbers come from the web app's own bucketOf.
    func testBlocksMatchTheWebApp() { XCTAssertEqual(["ig:one", "ig:two", "x:a_b", "th:page.ninety", "tt:five.am.lies"].map(Backend.block), ["a17","a23","a27","a23","a4"]) }

    @MainActor func testOnlyTheChangedFieldsAreSaved() async {
        Cloud.fill(Self.rows); let s = await open(); XCTAssertEqual(s.phase, .live); XCTAssertTrue(Cloud.writes.isEmpty)
        s.decide("ig:one", .queue); XCTAssertEqual(s.saving, .busy); await s.flush(); let r = Cloud.row("ig:one")!
        XCTAssertEqual(r["d"] as? String, "queue"); XCTAssertEqual((r["future"] as? [String: Bool])?["kept"], true); XCTAssertEqual([r["at"] as? Int, r["b"] as? Int], [5, 0]); XCTAssertEqual(r["r"] as? String, "TZ"); XCTAssertEqual(Cloud.writes.count, 1); XCTAssertEqual(s.saving, .saved)
        s.undo(); await s.flush(); XCTAssertEqual(Cloud.row("ig:one")?["d"] as? String ?? "", ""); s.decide("ig:one", .protect); await s.flush(); s.undo(); await s.flush(); XCTAssertNil(Cloud.row("ig:one")?["pr"])
        s.decide("ig:two", .done); await s.flush(); XCTAssertGreaterThan(Cloud.row("ig:two")?["at2"] as? Int ?? 0, 1_000_000_000_000)
        s.correct("ig:one", topics: ["Gossip"]); await s.flush(); let o = Cloud.row("ig:one")?["o"] as? [String: Any]; XCTAssertEqual(o?["t"] as? [String], ["AI"], "the AI's answer is kept for undoing"); XCTAssertEqual(Cloud.row("ig:one")?["m"] as? Int, 1)
        let again = await open(); XCTAssertEqual(again.account("ig:two")?.decision, "done"); XCTAssertEqual(again.account("ig:one")?.topics, ["Gossip"])
    }
    @MainActor func testAChangeOnAnotherDeviceSurvives() async {
        Cloud.fill(Self.rows); let s = await open(), k = Backend.block("ig:one")
        Cloud.meddle = { var b = Cloud.docs[k]!.body, r = b["rows"] as! [[String: Any]]; let i = r.firstIndex { $0["h"] as? String == "One" }!; r[i]["pr"] = 1; r.append(["p": "ig", "h": "from.web", "f": 1]); b["rows"] = r; Cloud.put(k, b) }
        s.decide("ig:one", .keep); await s.flush(); let r = Cloud.row("ig:one")!
        XCTAssertEqual(r["d"] as? String, "keep"); XCTAssertEqual(r["pr"] as? Int, 1, "the other device's change stays"); XCTAssertTrue((Cloud.docs[k]!.body["rows"] as! [[String: Any]]).contains { $0["h"] as? String == "from.web" })
    }
    @MainActor func testOfflineChangesWaitAndSurviveClosing() async {
        Cloud.fill(Self.rows); let s = await open(); Cloud.down = true; s.decide("ig:one", .protect); await s.flush(); XCTAssertEqual(s.saving, .waiting); XCTAssertNil(Cloud.row("ig:one")?["pr"])
        Cloud.down = false; let next = await open(); XCTAssertEqual(next.account("ig:one")?.pr, 1); XCTAssertEqual(Cloud.row("ig:one")?["pr"] as? Int, 1); XCTAssertFalse(FileManager.default.fileExists(atPath: file.path()))
    }
    @MainActor func testImportSavesARestorePointFirst() async {
        Cloud.fill(Self.rows); let s = await open(); let list = ListReader.Found(fol: [.init(h: "One", n: ""), .init(h: "fresh", n: "Fresh")], hasFol: true)
        Cloud.down = true; let no = await s.save(list, .ig, complete: true); XCTAssertNotNil(no); XCTAssertEqual(s.accounts.count, 4, "nothing changes without a restore point"); Cloud.down = false
        let ok = await s.save(list, .ig, complete: true); XCTAssertNil(ok); await s.flush()
        XCTAssertNotNil(Cloud.row("ig:fresh")); XCTAssertNil(Cloud.row("ig:two"), "no longer in the whole list"); XCTAssertNotNil(Cloud.row("x:new_b"), "other platforms stay"); XCTAssertEqual((Cloud.row("ig:one")?["future"] as? [String: Bool])?["kept"], true)
        let me = Cloud.docs["me"]!.body, p = (me["points"] as! [[String: Any]])[0], id = p["id"] as! String, text = (0..<(p["parts"] as! Int)).map { Cloud.docs["vault/\(id)-\($0)"]!.body["s"] as! String }.joined(), copy = try! JSONSerialization.jsonObject(with: Data(text.utf8)) as! [String: Any]
        XCTAssertEqual(copy["app"] as? String, "feed-cleanser"); XCTAssertEqual((copy["accounts"] as? [Any])?.count, 4); XCTAssertEqual(me["later"] as? String, "unknown"); XCTAssertNotNil((me["taste"] as? [String: Any])?["run"])
    }
    @MainActor func testReadingWithTheAI() async {
        Cloud.fill(Self.rows); let s = await open(); XCTAssertEqual(Set(s.unread.map(\.id)), ["ig:new.a", "x:new_b"])
        Cloud.ai = { a in let rows = a["rows"] as! [[String: Any]]; return (200, ["data": rows.indices.map { $0 == 0 ? ["i": 0, "k": "public", "t": ["AI", "Invented topic"], "c": 3, "g": "o", "r": "KE", "y": "Tools", "n": "A"] : ["i": $0, "k": "person", "t": ["AI"], "c": 2, "y": "private"] } + [["i": 99], ["odd": 1]]]) }
        let said = await s.readAll(); XCTAssertEqual(said, "2 read"); await s.flush()
        XCTAssertEqual(Cloud.asked.count, 1); let sent = (Cloud.asked[0]["args"] as! [String: Any])["rows"] as! [[String: Any]]; XCTAssertTrue(sent.allSatisfy { Set($0.keys) == ["p", "h", "n"] }, "only platform, username and name leave the iPhone")
        let first = s.account(sent[0]["p"] as! String + ":" + (sent[0]["h"] as! String))!, other = s.account(sent[1]["p"] as! String + ":" + (sent[1]["h"] as! String))!
        XCTAssertEqual(first.topics, ["AI"]); XCTAssertEqual([other.k, other.y], ["person", ""]); XCTAssertEqual(other.topics, []); XCTAssertEqual(Cloud.row(first.id)?["t"] as? [String], ["AI"]); XCTAssertNil(s.reading)
        Cloud.fill(Self.rows); let t = await open(); Cloud.ai = { _ in (429, ["error": "daily_limit"]) }; let limit = await t.readAll(); XCTAssertTrue(limit.contains("allowance")); XCTAssertEqual(t.unread.count, 2)
    }
    @MainActor func testSuggestionsAreSaved() async {
        Cloud.fill(Self.rows); let s = await open(); Cloud.ai = { _ in (200, ["data": [["h": "found", "n": "Found", "y": "Good"]]]) }
        _ = await s.find("AI", .ig); s.dismiss(s.suggestions.first { $0.h == "tip" }!); await s.noting?.value; let l = Cloud.docs["me"]!.body["sugs"] as! [[String: Any]]
        XCTAssertEqual(l.map { $0["h"] as? String }, ["tip", "found"]); XCTAssertEqual(l[0]["s"] as? String, "no"); XCTAssertEqual(l[1]["t"] as? [String], ["AI"])
    }
}
