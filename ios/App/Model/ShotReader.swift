import CoreGraphics
import Foundation
import Vision

/// Reads usernames from screenshots with Apple's text reader, on this iPhone. The person checks them before importing.
enum ShotReader {
    struct Word { var text: String, x: CGFloat }
    struct Line { var y, h: CGFloat, words: [Word] }

    static func handles(in image: Data, _ p: Platform) async throws -> [String] {
        var ask = RecognizeTextRequest(); ask.recognitionLevel = .accurate; ask.usesLanguageCorrection = false
        let found: [RecognizedTextObservation]
        do { found = try await ask.perform(on: image) } catch { throw ReadError("One of those pictures could not be read.") }
        let bits = found.compactMap { o -> (mid: CGFloat, h: CGFloat, words: [Word])? in
            guard let text = o.topCandidates(1).first?.string else { return nil }
            let b = o.boundingBox.cgRect; var at = 0; let all = max(1, text.count)
            let words = text.split(separator: " ", omittingEmptySubsequences: false).compactMap { w -> Word? in defer { at += w.count + 1 }; return w.isEmpty ? nil : Word(text: String(w), x: b.minX + b.width * CGFloat(at) / CGFloat(all)) }
            return (1 - b.midY, b.height, words)
        }.sorted { $0.mid < $1.mid }
        var lines: [Line] = []
        for b in bits {
            if let l = lines.last, abs(l.y - b.mid) < max(l.h, b.h) * 0.5 { lines[lines.count - 1].words += b.words; lines[lines.count - 1].h = max(l.h, b.h) } else { lines.append(Line(y: b.mid, h: b.h, words: b.words)) }
        }
        return pick(lines.map { l in var l = l; l.words.sort { $0.x < $1.x }; return l }, p)
    }

    private static let common = Set("following follow follower followers friend friends message remove requested search sort sorted by default verified subscribe subscriptions suggested mutual see all more back home post posts likes edit share profile threads replies reposts cancel done for you people account accounts categories contacts discover inbox least most interacted shown feed with in the and x".split(separator: " ").map(String.init))
    private static func trim(_ s: String) -> String { s.replacingOccurrences(of: "^[^@A-Za-z0-9_]+|[^A-Za-z0-9_]+$", with: "", options: .regularExpression) }

    /// Positions are fractions of the picture's width and height. Follows web/shots.js.
    static func pick(_ lines: [Line], _ p: Platform) -> [String] {
        func good(_ w: String) -> String? { guard let h = ListReader.handle(w, p), h.count > 2, !common.contains(h.lowercased()), !h.allSatisfy(\.isNumber) else { return nil }; return h }
        func once(_ l: [String]) -> [String] { var s = Set<String>(); return l.filter { s.insert($0.lowercased()).inserted } }
        let at = lines.flatMap { $0.words.map(\.text) }.filter { $0.range(of: "^[^A-Za-z0-9]?@[A-Za-z0-9_.]{3,}", options: .regularExpression) != nil }.compactMap { good(trim($0).replacingOccurrences(of: "@", with: "")) }
        // X, and TikTok in some versions, mark usernames with @.
        if p == .x || at.count > 2 { return once(at) }
        // Elsewhere each row is a username with a display name under it. Buttons sit on the right.
        var out: [String] = [], prev: Line?
        for l in lines {
            let left = l.words.filter { $0.x < 0.62 }, text = left.map { trim($0.text) }.filter { !$0.isEmpty && !($0.count < 3 && left.count > 1) }
            let h = text.count == 1 && left[0].x < 0.36 ? good(text[0]) : nil, under = prev.map { l.y - $0.y < max($0.h, l.h) * 1.95 } ?? false
            if let h, !under { out.append(h); prev = l } else if !text.isEmpty { prev = under ? nil : l }
        }
        return once(out)
    }
}
