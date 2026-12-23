import Compression
import Foundation

struct ReadError: LocalizedError { var errorDescription: String?; init(_ t: String) { errorDescription = t } }

/// Reads the exports people download from each platform, on this iPhone. Follows web/core.js, and tests compare the two.
enum ListReader {
    struct Row: Equatable { var h: String, n: String }
    struct Found: Equatable {
        var fol: [Row] = [], fans: [Row] = [], hasFol = false, hasFans = false, skipped = 0, dupes = 0
        fileprivate mutating func add(_ r: Row, fans isFan: Bool) { if isFan { fans.append(r) } else { fol.append(r) } }
    }

    static func handle(_ v: String, _ p: Platform) -> String? {
        var s = v.trimmingCharacters(in: .whitespacesAndNewlines)
        if s.range(of: "^https?:", options: [.regularExpression, .caseInsensitive]) != nil {
            guard let u = URLComponents(string: s), let host = u.host, host.range(of: #"(^|\.)(instagram|tiktok|threads|x|twitter)\.(com|net)$"#, options: [.regularExpression, .caseInsensitive]) != nil else { return nil }
            var parts = u.path.split(separator: "/", omittingEmptySubsequences: true).map(String.init); if parts.first == "_u" { parts.removeFirst() }
            s = parts.first ?? ""
        }
        if s.hasPrefix("@") { s.removeFirst() }
        let most = switch p { case .ig, .th: 30; case .tt: 24; case .x: 15 }
        guard s.range(of: "^[A-Za-z0-9_][A-Za-z0-9._]*$", options: .regularExpression) != nil, s.count <= most, !s.contains(".."), !s.hasSuffix("."), !(p == .x && s.contains(".")) else { return nil }
        return s
    }

    // MARK: One file

    static func read(name: String, text: String, _ p: Platform) throws -> Found {
        let ends = { (e: [String]) in e.contains { name.lowercased().hasSuffix($0) } }
        if ends([".json", ".js"]) { return try json(name, text, p) }
        var out = Found(); let isFan = name.range(of: "follower|fans", options: [.regularExpression, .caseInsensitive]) != nil
        if isFan { out.hasFans = true } else { out.hasFol = true }
        if ends([".html", ".htm"]) {
            for m in text.matches(of: /<a\b[^>]*?\bhref\s*=\s*["'](https?:[^"']+)["']/.ignoresCase()) { if let h = handle(String(m.1), p) { out.add(.init(h: h, n: ""), fans: isFan) } }
            return out
        }
        let lines = text.replacingOccurrences(of: "\u{FEFF}", with: "").components(separatedBy: .newlines).filter { !$0.trimmingCharacters(in: .whitespaces).isEmpty }
        let head = split(lines.first ?? "").map { $0.lowercased() }
        let column = { (pattern: String) in head.firstIndex { $0.range(of: pattern, options: .regularExpression) != nil } }
        // A header row says which column holds the username. Without one, the first column is used.
        let at = head.count > 1 ? column("^(user ?_?name|handle|screen_name)$") : nil
        let nameAt = at == nil ? 1 : column("^((full|display)[ _]?)?name$"), platAt = at == nil ? nil : head.firstIndex(of: "platform")
        for line in at == nil ? lines[...] : lines.dropFirst() {
            let l = line.trimmingCharacters(in: .whitespaces).replacingOccurrences(of: #"^Username:\s*"#, with: "", options: [.regularExpression, .caseInsensitive])
            if at == nil && l.range(of: #"^(date|handle|username)\b"#, options: [.regularExpression, .caseInsensitive]) != nil { continue }
            let row = split(l), cell = { (i: Int?) in i.flatMap { $0 < row.count ? row[$0] : nil } ?? "" }
            if !cell(platAt).isEmpty && cell(platAt).lowercased() != p.name.lowercased() { out.skipped += 1 }
            else if let h = handle(cell(at ?? 0), p) { out.add(.init(h: h, n: String(cell(nameAt).prefix(80))), fans: isFan) } else { out.skipped += 1 }
        }
        return out
    }
    private static func split(_ l: String) -> [String] {
        var out = [""], quoted = false; let c = Array(l); var i = 0
        while i < c.count {
            if c[i] == "\"" { if quoted && i + 1 < c.count && c[i + 1] == "\"" { out[out.count - 1].append("\""); i += 1 } else { quoted.toggle() } }
            else if !quoted && [",", "\t", ";"].contains(c[i]) { out.append("") } else { out[out.count - 1].append(c[i]) }
            i += 1
        }
        return out.map { $0.trimmingCharacters(in: .whitespaces) }
    }
    private static func json(_ name: String, _ text: String, _ p: Platform) throws -> Found {
        if text.range(of: #"^\s*window\.YTD\."#, options: .regularExpression) != nil { throw ReadError("The X archive only holds account numbers, not usernames. Use screenshots of your Following list.") }
        guard let doc = try? JSONSerialization.jsonObject(with: Data(text.replacingOccurrences(of: "\u{FEFF}", with: "").utf8)) else { throw ReadError("\(name) could not be read. Choose the original file from the platform.") }
        var out = Found()
        func take(_ list: [Any], _ isFan: Bool) {
            if isFan { out.hasFans = true } else { out.hasFol = true }
            for item in list {
                let o = item as? [String: Any], s = (o?["string_list_data"] as? [[String: Any]])?.first
                let tries: [Any?] = item is String ? [item] : [s?["value"], s?["href"], o?["title"], o?["UserName"], o?["Username"], o?["username"], o?["handle"], o?["screen_name"]]
                guard let h = tries.lazy.compactMap({ ($0 as? String).flatMap { handle($0, p) } }).first else { out.skipped += 1; continue }
                let n = ["full_name", "display_name", "name"].lazy.compactMap { o?[$0] as? String }.first { !$0.isEmpty } ?? ""
                out.add(.init(h: h, n: String(n.prefix(80))), fans: isFan)
            }
        }
        func walk(_ o: Any, _ depth: Int) {
            guard let o = o as? [String: Any], depth <= 6 else { return }
            for (k, v) in o {
                if let list = v as? [Any] {
                    if ["relationships_followers", "fanslist", "followers", "fans"].contains(k.lowercased()) { take(list, true) }
                    else if ["relationships_following", "following", "text_post_app_text_post_app_following", "data"].contains(k.lowercased()) { take(list, false) }
                } else { walk(v, depth + 1) }
            }
        }
        if let list = doc as? [Any] { take(list, name.range(of: #"^followers?([_-]\d+)?\."#, options: [.regularExpression, .caseInsensitive]) != nil) } else { walk(doc, 0) }
        return out
    }

    // MARK: The ZIP a platform sends

    /// Opens only the follower files, so a large export with photos and videos stays fast.
    static func zip(_ d: Data, _ p: Platform) throws -> [Found] {
        let bad = ReadError("This ZIP could not be opened. Unzip it in Files and choose the following file itself.")
        func number(_ at: Int, _ bytes: Int) throws -> Int {
            guard at >= 0, at + bytes <= d.count else { throw bad }
            return (0..<bytes).reduce(0) { $0 | Int(d[d.startIndex + at + $1]) << (8 * $1) }
        }
        func bytes(_ at: Int, _ n: Int) throws -> Data { guard at >= 0, n >= 0, at + n <= d.count else { throw bad }; return d.subdata(in: d.startIndex + at ..< d.startIndex + at + n) }
        guard d.count >= 22 else { throw bad }
        var end = d.count - 22; let stop = max(0, d.count - 65557)
        while end >= stop, try number(end, 4) != 0x06054b50 { end -= 1 }
        guard end >= stop else { throw bad }
        let size = try number(end + 12, 4); var at = try number(end + 16, 4); let last = at + size
        guard size <= 32_000_000, last <= d.count else { throw bad }
        struct Entry { var name: String, at, bytes, raw, how: Int }
        var found: [Entry] = []
        while at + 46 <= last {
            guard try number(at, 4) == 0x02014b50 else { throw bad }
            let len = try number(at + 28, 2), path = String(decoding: try bytes(at + 46, len), as: UTF8.self), name = path.split(separator: "/").last.map(String.init) ?? ""
            let fits = { (r: String, s: String) in s.range(of: r, options: [.regularExpression, .caseInsensitive]) != nil }
            let ok = p == .tt ? fits(#"(user_data.*\.json|^(following|followers?)( list)?\.txt)$"#, name) : fits(#"^(following|followers?)([_-]\d+)?\.(json|html?)$"#, name) && (p == .th) == fits("threads", path)
            if ok && !path.hasPrefix("__MACOSX") { found.append(Entry(name: name, at: try number(at + 42, 4), bytes: try number(at + 20, 4), raw: try number(at + 24, 4), how: try number(at + 10, 2))) }
            at += 46 + len + (try number(at + 30, 2)) + (try number(at + 32, 2))
        }
        guard !found.isEmpty else { throw ReadError("There is no \(p.name) following list in this ZIP. Check that you picked the right platform.") }
        let isJson = { (e: Entry) in e.name.lowercased().hasSuffix("json") }, only = found.contains(where: isJson)
        return try found.filter { !only || isJson($0) }.prefix(100).map { e in
            guard e.raw <= 200_000_000 else { throw bad }
            let from = e.at + 30 + (try number(e.at + 26, 2)) + (try number(e.at + 28, 2)), packed = try bytes(from, e.bytes)
            guard e.how == 0 || e.how == 8, let text = e.how == 8 ? unpack(packed, e.raw) : packed else { throw bad }
            return try read(name: e.name, text: String(decoding: text, as: UTF8.self), p)
        }
    }
    private static func unpack(_ d: Data, _ size: Int) -> Data? {
        guard size > 0, !d.isEmpty else { return Data() }
        var out = Data(count: size)
        let n = out.withUnsafeMutableBytes { o in d.withUnsafeBytes { i in compression_decode_buffer(o.bindMemory(to: UInt8.self).baseAddress!, size, i.bindMemory(to: UInt8.self).baseAddress!, d.count, nil, COMPRESSION_ZLIB) } }
        return n == size ? out : nil
    }

    static func merge(_ parts: [Found]) -> Found {
        var r = Found(), a = Set<String>(), b = Set<String>()
        for x in parts {
            r.hasFol = r.hasFol || x.hasFol; r.hasFans = r.hasFans || x.hasFans; r.skipped += x.skipped
            for i in x.fol { if a.insert(i.h.lowercased()).inserted { r.fol.append(i) } else { r.dupes += 1 } }
            for i in x.fans { if b.insert(i.h.lowercased()).inserted { r.fans.append(i) } else { r.dupes += 1 } }
        }
        return r
    }

    // MARK: Joining it to the list

    struct Change: Equatable { var added = 0, same = 0, left = 0, confirmed = 0, reopened = 0 }

    /// `complete` means the file is the whole following list, so a missing account was unfollowed.
    /// Anything the person decided, protected or corrected stays, even when the account is missing.
    static func apply(_ r: Found, to list: [Account], _ p: Platform, complete: Bool) -> (accounts: [Account], change: Change) {
        var info = Change(), order = list.map(\.id), all = Dictionary(list.map { ($0.id, $0) }, uniquingKeysWith: { a, _ in a })
        func matters(_ a: Account) -> Bool { a.decision == "done" || a.decision == "keep" || a.pr == 1 || a.m == 1 || a.km == 1 }
        let fol = Set(r.fol.map { $0.h.lowercased() }), fans = Set(r.fans.map { $0.h.lowercased() })
        if r.hasFol {
            if complete { for id in order { if var a = all[id], a.p == p.rawValue, a.f == 1, !fol.contains(a.h.lowercased()) {
                if a.decision == "done" { info.confirmed += 1 } else { info.left += 1 }
                a.f = 0; all[id] = a.b != 1 && !matters(a) ? nil : a
            } } }
            for x in r.fol {
                let id = p.rawValue + ":" + x.h.lowercased()
                guard var a = all[id] else { all[id] = Account(p: p.rawValue, h: x.h, n: x.n, f: 1); order.append(id); info.added += 1; continue }
                if a.f != 1 { info.added += 1; if a.decision == "done" { a.d = "" } } else if a.decision == "done" && complete { a.d = "queue"; info.reopened += 1 }
                a.f = 1; if !x.n.isEmpty && (a.n ?? "").isEmpty { a.n = x.n }; all[id] = a
            }
            info.same = r.fol.count - info.added
        }
        if r.hasFans {
            if complete { for id in order { if var a = all[id], a.p == p.rawValue, a.b == 1, !fans.contains(a.h.lowercased()) { a.b = 0; all[id] = a.f != 1 && !matters(a) ? nil : a } } }
            for x in r.fans {
                let id = p.rawValue + ":" + x.h.lowercased()
                if var a = all[id] { a.b = 1; all[id] = a } else { all[id] = Account(p: p.rawValue, h: x.h, n: x.n, f: 0, b: 1); order.append(id) }
            }
        }
        var seen = Set<String>(); return (order.compactMap { seen.insert($0).inserted ? all[$0] : nil }, info)
    }
}
