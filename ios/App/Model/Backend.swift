import CryptoKit
import Foundation

/// What the app reads from the person's saved list.
struct RemoteFeed: Equatable { var accounts: [Account]; var weights: [String: Int]; var custom: [String]; var back: Bool; var suggestions: [Suggestion] = []; var isNew = false }

struct Login: Codable, Equatable { var access, refresh: String; var expires: Date; var email, name: String }

enum BackendError: Error { case signedOut, offline, limit, busy, notAllowed(String) }

/// The same login and saved list as the web app. Saving is in Saving.swift.
@MainActor
final class Backend {
    // Both values are public. The web app ships the same two in web/config.js.
    static let url = URL(string: "https://bwntobiodvymjtawudmu.supabase.co")!, key = "sb_publishable_VlEAPdbK3e3HzmT9NWIl-Q_hbmGMpvE"
    static let scheme = "feedcleanser", redirect = "feedcleanser://auth"

    private let session: URLSession, vault: LoginVault
    private(set) var login: Login?
    init(session: URLSession = .init(configuration: .ephemeral), vault: LoginVault = KeychainVault()) { self.session = session; self.vault = vault; login = vault.load() }

    // MARK: Sign in with Google, using a one-time proof (PKCE) so a stolen reply is useless

    struct Proof {
        let verifier: String
        init(verifier: String? = nil) { self.verifier = verifier ?? Data((0..<48).map { _ in UInt8.random(in: .min ... .max) }).base64url }
        var challenge: String { Data(SHA256.hash(data: Data(verifier.utf8))).base64url }
    }
    static func signInPage(_ proof: Proof) -> URL {
        url.appending(path: "auth/v1/authorize").appending(queryItems: [.init(name: "provider", value: "google"), .init(name: "redirect_to", value: redirect), .init(name: "code_challenge", value: proof.challenge), .init(name: "code_challenge_method", value: "s256")])
    }
    func finish(_ reply: URL, _ proof: Proof) async throws {
        let items = URLComponents(url: reply, resolvingAgainstBaseURL: false)?.queryItems ?? []
        guard let code = items.first(where: { $0.name == "code" })?.value else { throw BackendError.notAllowed(items.first { $0.name == "error_description" }?.value ?? "Google did not finish the sign-in.") }
        try await token("pkce", ["auth_code": code, "code_verifier": proof.verifier])
    }
    func signOut() async {
        if let login { var r = request("auth/v1/logout", [.init(name: "scope", value: "local")]); r.httpMethod = "POST"; r.setValue("Bearer " + login.access, forHTTPHeaderField: "Authorization"); _ = try? await session.data(for: r) }
        forget()
    }
    private func forget() { login = nil; vault.save(nil) }

    private struct TokenReply: Decodable {
        struct User: Decodable { struct Meta: Decodable { var full_name, name: String? }; var email: String?; var user_metadata: Meta? }
        var access_token, refresh_token: String; var expires_in: Double; var user: User?
    }
    private func token(_ kind: String, _ body: [String: String]) async throws {
        var r = request("auth/v1/token", [.init(name: "grant_type", value: kind)]); r.httpMethod = "POST"
        r.setValue("application/json", forHTTPHeaderField: "Content-Type"); r.httpBody = try JSONEncoder().encode(body)
        let (data, status) = try await send(r)
        guard status == 200, let t = try? JSONDecoder().decode(TokenReply.self, from: data) else {
            // Only a clear "no" ends the login. A server problem keeps it for the next try.
            if (400..<500).contains(status) && status != 429 { if kind == "refresh_token" { forget() }; throw BackendError.signedOut }
            throw BackendError.offline
        }
        let new = Login(access: t.access_token, refresh: t.refresh_token, expires: .now + t.expires_in, email: t.user?.email ?? login?.email ?? "", name: t.user?.user_metadata?.full_name ?? t.user?.user_metadata?.name ?? login?.name ?? "")
        login = new; vault.save(new)
    }

    // MARK: Reading the saved list

    func load() async throws -> RemoteFeed {
        // Restore points are left out. The database itself only ever returns the signed-in person's own rows.
        let (data, status) = try await documents("GET", [("select", "path,body"), ("path", "not.like.vault*")])
        if status == 401 { throw BackendError.signedOut }
        guard status == 200 else { throw BackendError.offline }
        return try Self.read(data)
    }

    /// The login to use now, renewed first when it is about to run out.
    private func access() async throws -> String {
        if let l = login, l.expires < .now + 60 { try await token("refresh_token", ["refresh_token": l.refresh]) }
        guard let login else { throw BackendError.signedOut }
        return login.access
    }
    /// The person's own number, from the middle part of the login token.
    var userID: String {
        let part = (login?.access ?? "").split(separator: ".").dropFirst().first.map(String.init) ?? "", plain = part.replacingOccurrences(of: "-", with: "+").replacingOccurrences(of: "_", with: "/")
        guard let d = Data(base64Encoded: plain + String(repeating: "=", count: (4 - plain.count % 4) % 4)), let o = try? JSONSerialization.jsonObject(with: d) as? [String: Any] else { return "" }
        return o["sub"] as? String ?? ""
    }
    func documents(_ method: String, _ query: [(String, String)], _ body: [String: Any]? = nil, prefer: String? = nil) async throws -> (Data, Int) {
        let access = try await access()
        var r = request("rest/v1/documents", query.map { .init(name: $0.0, value: $0.1) }); r.httpMethod = method; r.setValue("Bearer " + access, forHTTPHeaderField: "Authorization")
        if let prefer { r.setValue(prefer, forHTTPHeaderField: "Prefer") }
        if let body { r.setValue("application/json", forHTTPHeaderField: "Content-Type"); r.httpBody = try JSONSerialization.data(withJSONObject: body) }
        return try await send(r)
    }
    func ai(_ body: Data) async throws -> (Data, Int) {
        let access = try await access()
        var r = request("functions/v1/ai", []); r.httpMethod = "POST"; r.timeoutInterval = 60; r.httpBody = body
        r.setValue("Bearer " + access, forHTTPHeaderField: "Authorization"); r.setValue("application/json", forHTTPHeaderField: "Content-Type")
        return try await send(r)
    }

    /// Asks the web app's own AI server for accounts. It uses the same daily allowance.
    func suggest(_ topic: String, _ p: Platform, less: [String], old: [String], topics: [String]) async throws -> [Suggestion] {
        struct Ask: Encodable { struct Args: Encodable { var p, t, x: String; var less, old, topics: [String] }; var task = "suggest"; var args: Args }
        struct Item: Decodable { var h: String; var n, y: String? }
        struct Reply: Decodable { var data: [Item]?; var error: String? }
        let body = try JSONEncoder().encode(Ask(args: .init(p: p.rawValue, t: topic, x: "", less: less, old: old, topics: topics)))
        let (data, status) = try await ai(body), reply = try? JSONDecoder().decode(Reply.self, from: data)
        guard status == 200, let items = reply?.data else { throw switch reply?.error { case "daily_limit": BackendError.limit; case "busy": BackendError.busy; default: BackendError.offline } }
        return items.map { Suggestion(p: p.rawValue, h: $0.h, n: $0.n.map { String($0.prefix(80)) }, y: $0.y.map { String($0.prefix(160)) }) }
    }

    /// One damaged row is skipped, so it can never hide the rest of the list.
    nonisolated static func read(_ data: Data) throws -> RemoteFeed {
        struct Lossy<T: Decodable>: Decodable { var value: T?; init(from d: Decoder) throws { value = try? T(from: d) } }
        struct Rules: Decodable { var back: Bool? }
        struct Taste: Decodable { var w: [String: Lossy<Int>]?; var custom: [Lossy<String>]?; var rules: Rules? }
        struct Body: Decodable { var rows: [Lossy<Account>]?; var taste: Taste?; var sugs: [Lossy<Suggestion>]? }
        struct Doc: Decodable { var path: String; var body: Body }
        var out = RemoteFeed(accounts: [], weights: [:], custom: [], back: false, isNew: true), seen = Set<String>()
        for d in try JSONDecoder().decode([Lossy<Doc>].self, from: data).compactMap(\.value) {
            if d.path == "me" { out.isNew = false; out.weights = d.body.taste?.w?.compactMapValues(\.value) ?? [:]; out.custom = d.body.taste?.custom?.compactMap(\.value) ?? []; out.back = d.body.taste?.rules?.back ?? false; out.suggestions = d.body.sugs?.compactMap(\.value).filter { Platform(rawValue: $0.p) != nil } ?? [] }
            else if d.path.hasPrefix("a") { for a in d.body.rows?.compactMap(\.value) ?? [] where Platform(rawValue: a.p) != nil && !a.h.isEmpty && seen.insert(a.id).inserted { out.accounts.append(a) } }
        }
        return out
    }

    private func request(_ path: String, _ query: [URLQueryItem]) -> URLRequest {
        var c = URLComponents(url: Self.url.appending(path: path), resolvingAgainstBaseURL: false)!
        // A plus sign in a query means a space to the server, and saved times contain one.
        if !query.isEmpty { c.queryItems = query; c.percentEncodedQuery = c.percentEncodedQuery?.replacingOccurrences(of: "+", with: "%2B") }
        var r = URLRequest(url: c.url!, timeoutInterval: 25); r.setValue(Self.key, forHTTPHeaderField: "apikey"); return r
    }
    private func send(_ r: URLRequest) async throws -> (Data, Int) {
        do { let (d, x) = try await session.data(for: r); return (d, (x as? HTTPURLResponse)?.statusCode ?? 0) } catch { throw BackendError.offline }
    }
}

private extension Data { var base64url: String { base64EncodedString().replacingOccurrences(of: "+", with: "-").replacingOccurrences(of: "/", with: "_").replacingOccurrences(of: "=", with: "") } }

/// Keeps the login between openings.
protocol LoginVault { func load() -> Login?; func save(_ login: Login?) }

/// In the iPhone's Keychain, on this device only.
struct KeychainVault: LoginVault {
    private var query: [CFString: Any] { [kSecClass: kSecClassGenericPassword, kSecAttrService: "feed-cleanser", kSecAttrAccount: "login"] }
    func load() -> Login? {
        var out: CFTypeRef?
        guard SecItemCopyMatching(query.merging([kSecReturnData: true]) { $1 } as CFDictionary, &out) == errSecSuccess, let data = out as? Data else { return nil }
        return try? JSONDecoder().decode(Login.self, from: data)
    }
    func save(_ login: Login?) {
        SecItemDelete(query as CFDictionary)
        guard let login, let data = try? JSONEncoder().encode(login) else { return }
        SecItemAdd(query.merging([kSecValueData: data, kSecAttrAccessible: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly]) { $1 } as CFDictionary, nil)
    }
}
