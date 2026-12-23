import XCTest
@testable import FeedCleanser

/// The sign-in and reading, against a stand-in server. No real account is used.
final class BackendTests: XCTestCase {
    final class Stub: URLProtocol {
        nonisolated(unsafe) static var log: [(method: String, path: String, query: String, auth: String?, body: [String: String])] = []
        nonisolated(unsafe) static var reply: (URLRequest) -> (Int, String)? = { _ in nil }
        override class func canInit(with r: URLRequest) -> Bool { true }
        override class func canonicalRequest(for r: URLRequest) -> URLRequest { r }
        override func stopLoading() {}
        override func startLoading() {
            var data = Data(); if let s = request.httpBodyStream { s.open(); var b = [UInt8](repeating: 0, count: 4096); while case let n = s.read(&b, maxLength: 4096), n > 0 { data.append(contentsOf: b[0..<n]) }; s.close() }
            Self.log.append((request.httpMethod ?? "", request.url!.path(), request.url!.query() ?? "", request.value(forHTTPHeaderField: "Authorization"), (try? JSONDecoder().decode([String: String].self, from: data)) ?? [:]))
            guard let (code, text) = Self.reply(request) else { client?.urlProtocol(self, didFailWithError: URLError(.notConnectedToInternet)); return }
            client?.urlProtocol(self, didReceive: HTTPURLResponse(url: request.url!, statusCode: code, httpVersion: nil, headerFields: nil)!, cacheStoragePolicy: .notAllowed)
            client?.urlProtocol(self, didLoad: Data(text.utf8)); client?.urlProtocolDidFinishLoading(self)
        }
    }
    final class Memory: LoginVault { var kept: Login?; init(_ l: Login? = nil) { kept = l }; func load() -> Login? { kept }; func save(_ l: Login?) { kept = l } }

    static let token = #"{"access_token":"new-access","refresh_token":"new-refresh","expires_in":3600,"user":{"email":"sample@example.com","user_metadata":{"full_name":"Sample Person"}}}"#
    static let docs = #"""
    [{"path":"me","body":{"demo":false,"taste":{"w":{"AI":1,"Gossip":-1,"Chess":1,"Odd":"x"},"custom":["Chess"],"rules":{"back":true},"run":{"ids":[]}},"sugs":[{"p":"ig","h":"saved.tip","n":"Saved","y":"Why","t":["AI"],"at":1},{"p":"ig","h":"used","t":["AI"],"s":"done"},{"p":4}]}},
     {"path":"a3","body":{"rows":[{"p":"ig","h":"One","n":"","f":1,"b":0,"c":3,"k":"public","t":["Chess"],"at":1,"g":"m","r":"TZ","y":"Plays"},{"p":"ig","h":"two","n":"Two","f":1,"b":0,"c":3,"k":"public","t":["Gossip"],"at":1},{"p":"ig","h":5},{"p":"myspace","h":"old","f":1}]}},
     {"path":"a9","body":{"rows":[{"p":"ig","h":"friend","f":1,"b":1,"c":3,"k":"public","t":["Gossip"]},{"p":"ig","h":"fan","f":0,"b":1},{"p":"ig","h":"ONE","f":1}]}}]
    """#
    @MainActor private func make(_ login: Login? = nil) -> (Backend, Memory) {
        Stub.log = []; let c = URLSessionConfiguration.ephemeral; c.protocolClasses = [Stub.self]; let m = Memory(login)
        return (Backend(session: URLSession(configuration: c), vault: m), m)
    }
    private func login(_ seconds: Double) -> Login { Login(access: "old-access", refresh: "old-refresh", expires: .now + seconds, email: "sample@example.com", name: "Sample") }

    @MainActor func testSignInThenReadOnlyLoading() async throws {
        let (b, m) = make(); let store = FeedStore(backend: b); let proof = Backend.Proof(verifier: "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk")
        XCTAssertEqual(proof.challenge, "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM", "the worked example in RFC 7636")
        let page = Backend.signInPage(proof).absoluteString
        for part in ["provider=google", "redirect_to=feedcleanser://auth", "code_challenge=E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM", "code_challenge_method=s256"] { XCTAssertTrue(page.removingPercentEncoding!.contains(part), page) }
        XCTAssertFalse(page.contains(proof.verifier)); XCTAssertGreaterThanOrEqual(Backend.Proof().verifier.count, 43); XCTAssertNotEqual(Backend.Proof().verifier, Backend.Proof().verifier)
        Stub.reply = { $0.url!.path().contains("token") ? (200, Self.token) : (200, Self.docs) }
        try await b.finish(URL(string: "feedcleanser://auth?code=abc")!, proof)
        XCTAssertEqual(Stub.log[0].body, ["auth_code": "abc", "code_verifier": proof.verifier]); XCTAssertEqual(m.kept?.access, "new-access")
        await store.open()
        XCTAssertEqual(store.phase, .live); XCTAssertEqual([store.accounts.count, store.following.count], [4, 3], "a damaged row, an unknown platform and a repeat are skipped")
        XCTAssertEqual(store.offTopic.map(\.id), ["ig:two"], "an account that follows back is protected by the saved rule")
        XCTAssertTrue(store.topics.contains("Chess")); XCTAssertEqual(store.judge(store.account("ig:one")!).verdict, .fits); XCTAssertEqual(store.tally.score, 50); XCTAssertEqual(store.firstName, "Sample"); XCTAssertEqual(store.suggestions.map(\.h), ["saved.tip"])
        // Deciding, undoing and correcting never contact the server.
        let n = Stub.log.count; store.decide("ig:two", .queue); store.undo(); store.correct("ig:two", topics: ["AI"]); XCTAssertEqual(Stub.log.count, n)
        await store.open(); XCTAssertTrue(Stub.log.filter { !$0.path.contains("/auth/") }.allSatisfy { $0.method == "GET" && $0.path == "/rest/v1/documents" && $0.query.contains("vault") && $0.auth == "Bearer new-access" })
        await store.signOut(); XCTAssertNil(m.kept); XCTAssertEqual(store.phase, .sample); XCTAssertEqual(store.accounts.count, 60)
    }
    @MainActor func testFindingAccounts() async {
        let (b, _) = make(login(900)); let store = FeedStore(backend: b)
        var answer = (200, #"{"data":[{"h":"@New.One","n":"New","y":"Good"},{"h":"one","n":"Followed"},{"h":"bad name"},{"h":"new.one"}]}"#)
        Stub.reply = { $0.url!.path().contains("functions") ? answer : (200, Self.docs) }
        let refused = await store.find("AI", .ig); XCTAssertEqual(refused, "Sign in to find real accounts."); XCTAssertTrue(Stub.log.isEmpty)
        await store.open(); let said = await store.find("AI", .ig)
        XCTAssertTrue(said.hasPrefix("1 found"), said); XCTAssertEqual(store.suggestions.map(\.h), ["New.One", "saved.tip"]); XCTAssertEqual(Stub.log.last?.path, "/functions/v1/ai")
        answer = (429, #"{"error":"daily_limit"}"#); let limit = await store.find("AI", .ig); XCTAssertTrue(limit.contains("limit for today"))
        store.dismiss(store.suggestions[0]); XCTAssertEqual(store.suggestions.count, 1)
    }
    @MainActor func testOldLoginIsRenewedOnce() async throws {
        let (b, m) = make(login(-5)); Stub.reply = { $0.url!.path().contains("token") ? (200, Self.token) : (200, Self.docs) }
        _ = try await b.load(); _ = try await b.load()
        XCTAssertEqual(Stub.log.map(\.path), ["/auth/v1/token", "/rest/v1/documents", "/rest/v1/documents"]); XCTAssertEqual(Stub.log[0].body, ["refresh_token": "old-refresh"]); XCTAssertEqual(m.kept?.refresh, "new-refresh")
    }
    @MainActor func testOfflineKeepsTheLoginAndARefusalEndsIt() async {
        var (b, m) = make(login(-5)); Stub.reply = { _ in nil }; var store = FeedStore(backend: b); await store.open()
        XCTAssertNotNil(m.kept); if case .failed = store.phase {} else { XCTFail("offline should say so") }
        (b, m) = make(login(-5)); Stub.reply = { _ in (503, "") }; store = FeedStore(backend: b); await store.open(); XCTAssertNotNil(m.kept)
        (b, m) = make(login(-5)); Stub.reply = { _ in (400, "{}") }; store = FeedStore(backend: b); await store.open(); XCTAssertNil(m.kept); XCTAssertEqual(store.accounts.count, 60)
        do { try await b.finish(URL(string: "feedcleanser://auth?error=x&error_description=Denied")!, .init()); XCTFail() } catch BackendError.notAllowed(let w) { XCTAssertEqual(w, "Denied") } catch { XCTFail("\(error)") }
    }
    @MainActor func testARealSizedListStaysQuick() {
        let s = FeedStore(); s.showBigSample(); XCTAssertEqual(s.following.count, 1980); XCTAssertGreaterThan(s.offTopic.count, 100)
        let id = s.offTopic[0].id, t = Date.now; for _ in 0..<10 { s.decide(id, .queue); s.undo() }
        let each = Date.now.timeIntervalSince(t) / 20 * 1000; print("SPEED one decision with 1,980 accounts: \(Int(each)) ms"); XCTAssertLessThan(each, 120)
    }
    func testProfileLinks() {
        XCTAssertEqual(Platform.ig.page("a.b_c")?.absoluteString, "https://www.instagram.com/a.b_c/"); XCTAssertEqual(Platform.th.page("x")?.absoluteString, "https://www.threads.com/@x"); XCTAssertNil(Platform.x.page("../evil?x"))
    }
}
