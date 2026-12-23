import Foundation

/// One account's change, as the fields that differ. Everything else in the saved row is left alone, including fields this app does not know.
struct RowEdit: Codable, Equatable {
    enum Field: Codable, Equatable { case text(String), number(Int), list([String]), removed }
    var p: String, h: String, set: [String: Field] = [:], gone = false, added = false
    var id: String { p + ":" + h.lowercased() }

    init?(from old: Account?, to new: Account?) {
        guard let one = new ?? old, old != new else { return nil }
        p = one.p; h = one.h; gone = new == nil; added = old == nil
        guard let new else { return }
        func text(_ k: String, _ a: String?, _ b: String?) { if a != b { set[k] = b.map(Field.text) ?? Field.removed } }
        func number(_ k: String, _ a: Int?, _ b: Int?) { if a != b { set[k] = b.map(Field.number) ?? Field.removed } }
        text("n", old?.n, new.n); text("y", old?.y, new.y); text("k", old?.k, new.k); text("d", old?.d, new.d); text("s", old?.s, new.s); text("g", old?.g, new.g); text("r", old?.r, new.r)
        number("f", old?.f, new.f); number("b", old?.b, new.b); number("c", old?.c, new.c); number("pr", old?.pr, new.pr); number("m", old?.m, new.m); number("km", old?.km, new.km)
        if old?.t != new.t { set["t"] = new.t.map(Field.list) ?? Field.removed }
    }

    /// Changes the saved rows the way the web app would.
    func apply(to rows: inout [[String: Any]], now: Int) {
        let at = rows.firstIndex { r in guard let p = r["p"] as? String, let h = r["h"] as? String else { return false }; return p + ":" + h.lowercased() == id }
        if gone { if let at { rows.remove(at: at) }; return }
        // Someone removed it on another device in the meantime, so it is not brought back.
        guard at != nil || added else { return }
        var row = at.map { rows[$0] } ?? ["p": p, "h": h, "at": now]
        // The first correction keeps what the AI said, so it can be undone in the web app.
        if set["m"] == .number(1), row["o"] == nil, at != nil { row["o"] = ["t": row["t"] ?? [String](), "c": row["c"] ?? 0, "k": row["k"] ?? "", "s": row["s"] ?? ""]; row["s"] = nil }
        for (k, v) in set { switch v { case .text(let x): row[k] = x; case .number(let x): row[k] = x; case .list(let x): row[k] = x; case .removed: row[k] = nil } }
        if set["d"] == .text("done") { row["at2"] = now }
        if let at { rows[at] = row } else { rows.append(row) }
    }
}

extension Backend {
    /// The web app spreads the list over 32 saved blocks. This is the same rule.
    nonisolated static func block(_ id: String) -> String { "a\(id.utf16.reduce(UInt32(7)) { $0 &* 31 &+ UInt32($1) } % 32)" }
    nonisolated static var now: Int { Int(Date.now.timeIntervalSince1970 * 1000) }

    func save(_ edits: [RowEdit]) async throws {
        let now = Self.now
        for (path, list) in Dictionary(grouping: edits, by: { Self.block($0.id) }).sorted(by: { $0.key < $1.key }) {
            try await change(path) { body in var rows = body["rows"] as? [[String: Any]] ?? []; for e in list { e.apply(to: &rows, now: now) }; body["rows"] = rows }
        }
    }

    /// Reads one block, edits it, and writes it only if nobody else changed it in between. Otherwise it reads again.
    func change(_ path: String, _ edit: (inout [String: Any]) -> Void) async throws {
        for _ in 0..<5 {
            let (data, status) = try await documents("GET", [("select", "body,updated_at"), ("path", "eq." + path)])
            guard status == 200, let found = try? JSONSerialization.jsonObject(with: data) as? [[String: Any]] else { throw status == 401 ? BackendError.signedOut : BackendError.offline }
            var body = found.first?["body"] as? [String: Any] ?? [:]; edit(&body)
            let sent: (Data, Int)
            if let stamp = found.first?["updated_at"] as? String {
                sent = try await documents("PATCH", [("path", "eq." + path), ("updated_at", "eq." + stamp), ("select", "path")], ["body": body], prefer: "return=representation")
            } else {
                sent = try await documents("POST", [("on_conflict", "user_id,path"), ("select", "path")], ["user_id": userID, "path": path, "body": body], prefer: "resolution=ignore-duplicates,return=representation")
            }
            guard (200..<300).contains(sent.1) else { throw sent.1 == 401 ? BackendError.signedOut : BackendError.offline }
            if let written = try? JSONSerialization.jsonObject(with: sent.0) as? [Any], !written.isEmpty { return }
        }
        throw BackendError.offline
    }

    /// A copy of everything, made before an import. The web app lists and restores it.
    func keepPoint(_ why: String) async throws {
        let (data, status) = try await documents("GET", [("select", "path,body"), ("path", "not.like.vault*")])
        guard status == 200, let docs = try? JSONSerialization.jsonObject(with: data) as? [[String: Any]] else { throw BackendError.offline }
        let body = { (d: [String: Any]) in d["body"] as? [String: Any] ?? [:] }, me = docs.first { $0["path"] as? String == "me" }.map(body) ?? [:]
        let rows = docs.filter { ($0["path"] as? String)?.wholeMatch(of: /a\d+/) != nil }.flatMap { body($0)["rows"] as? [[String: Any]] ?? [] }
        guard !rows.isEmpty else { return }
        let whole: [String: Any] = ["app": "feed-cleanser", "v": 10, "taste": me["taste"] ?? [String: Any](), "counts": me["counts"] ?? [String: Any](), "sugs": me["sugs"] ?? [Any](), "accounts": rows]
        let text = Array(String(decoding: try JSONSerialization.data(withJSONObject: whole), as: UTF8.self)), size = 40_000, at = Self.now, id = "p\(at)", parts = (text.count + size - 1) / size
        for i in 0..<parts {
            let (_, status) = try await documents("POST", [("on_conflict", "user_id,path")], ["user_id": userID, "path": "vault/\(id)-\(i)", "body": ["s": String(text[i * size ..< min(text.count, (i + 1) * size)])]], prefer: "resolution=merge-duplicates")
            guard (200..<300).contains(status) else { throw BackendError.offline }
        }
        var old: [[String: Any]] = []
        try await change("me") { me in
            let all = [["id": id, "at": at, "why": why, "n": rows.count, "parts": parts]] + (me["points"] as? [[String: Any]] ?? []); old = Array(all.dropFirst(3)); me["points"] = Array(all.prefix(3))
        }
        for p in old { if let id = p["id"] as? String, let n = p["parts"] as? Int { for i in 0..<n { _ = try? await documents("DELETE", [("path", "eq.vault/\(id)-\(i)")]) } } }
    }

    // MARK: Reading accounts with the AI

    struct Said: Decodable { var i: Int; var k, g, r, n, y: String?; var t: [String]?; var c, known: Int? }

    /// Sends platform, username and display name for up to 25 accounts. Nothing else about the person or the list is sent.
    func read(_ rows: [Account], topics: [String]) async throws -> [Said] {
        struct Row: Encodable { var p, h, n: String }
        struct Ask: Encodable { struct Args: Encodable { var rows: [Row]; var topics: [String]; var fresh = false }; var task = "read"; var args: Args }
        struct Lossy: Decodable { var value: Said?; init(from d: Decoder) throws { value = try? Said(from: d) } }
        struct Reply: Decodable { var data: [Lossy]?; var error: String?; var wait: Double? }
        let body = try JSONEncoder().encode(Ask(args: .init(rows: rows.map { Row(p: $0.p, h: $0.h, n: $0.n ?? "") }, topics: topics)))
        for turn in 0... {
            let (data, status) = try await ai(body), reply = try? JSONDecoder().decode(Reply.self, from: data)
            if status == 200, let list = reply?.data { return list.compactMap(\.value) }
            switch reply?.error {
            case "daily_limit": throw BackendError.limit
            // The free AI allows a few requests a minute, so wait and carry on.
            case "busy": guard turn < 4, let wait = reply?.wait, wait <= 70 else { throw BackendError.busy }; try await Task.sleep(for: .seconds(max(3, wait) + 1))
            default: throw BackendError.offline
            }
        }
        throw BackendError.busy
    }
}

/// Changes that have not reached the server yet, kept in the app's own protected storage in case it closes first.
struct Outbox {
    var file: URL?
    struct Letter: Codable { var email: String; var edits: [RowEdit] }
    static let standard = Outbox(file: URL.applicationSupportDirectory.appending(path: "unsaved.json"))
    func load(_ email: String) -> [RowEdit] { guard let file, let d = try? Data(contentsOf: file), let l = try? JSONDecoder().decode(Letter.self, from: d), l.email == email else { return [] }; return l.edits }
    func keep(_ email: String, _ edits: [RowEdit]) {
        guard let file else { return }
        if edits.isEmpty { try? FileManager.default.removeItem(at: file); return }
        try? FileManager.default.createDirectory(at: file.deletingLastPathComponent(), withIntermediateDirectories: true)
        try? JSONEncoder().encode(Letter(email: email, edits: edits)).write(to: file, options: [.atomic, .completeFileProtection])
    }
}
