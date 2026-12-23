import SwiftUI

/// What one bubble stands for.
struct BubbleNode: Identifiable, Equatable {
    enum Kind { case action, off, fits, neutral }
    var id: String, title: String, count: Int?, kind: Kind, weight: Double
}

/// Moves the bubbles: each drifts, is pulled towards its place, and pushes its neighbours when they touch.
@MainActor
final class BubbleEngine {
    struct Bubble: Identifiable {
        var node: BubbleNode, at: CGPoint, velocity = CGVector.zero
        var radius: CGFloat, goal: CGFloat, scale: CGFloat, delay: Double, leaving = false, phase: Double
        var id: String { node.id }
    }
    private(set) var bubbles: [Bubble] = []
    private var nodes: [BubbleNode] = [], area = CGSize.zero, floor: CGFloat = 0
    private var last: Date?, clock = 0.0
    private var held: (id: String, at: CGPoint)?

    /// Returns the bubbles for this moment. `floor` is the height covered by the tab bar.
    func frame(at date: Date, nodes new: [BubbleNode], in size: CGSize, floor: CGFloat, calm: Bool) -> [Bubble] {
        guard size.width > 0, size.height > 0 else { return [] }
        if new != nodes || size != area || floor != self.floor { sync(new, size, floor, calm) }
        guard !calm else { return bubbles }
        let dt = min(1 / 30, max(0, date.timeIntervalSince(last ?? date))); last = date
        if dt > 0 { clock += dt; step(dt, drift: true); grow(dt) }
        return bubbles
    }

    func grab(_ id: String, _ at: CGPoint) { held = (id, at) }
    func drop(_ id: String, _ speed: CGSize) {
        held = nil
        guard let i = bubbles.firstIndex(where: { $0.id == id }) else { return }
        bubbles[i].velocity = CGVector(dx: speed.width.clamped(900), dy: speed.height.clamped(900))
    }

    // MARK: Layout

    private func sync(_ new: [BubbleNode], _ size: CGSize, _ floor: CGFloat, _ calm: Bool) {
        let first = bubbles.isEmpty || Set(new.map(\.id)).isDisjoint(with: nodes.map(\.id).filter { $0 != "clean" })
        nodes = new; area = size; self.floor = floor
        let radii = sizes(new)
        if first { bubbles = [] }
        for i in bubbles.indices where radii[bubbles[i].id] == nil { bubbles[i].leaving = true; bubbles[i].goal = 0 }
        for (i, node) in new.enumerated() {
            let r = radii[node.id] ?? 40
            if let k = bubbles.firstIndex(where: { $0.id == node.id }) { bubbles[k].node = node; bubbles[k].goal = r; bubbles[k].leaving = false; continue }
            // A golden-angle spiral, with the off-topic ones placed nearest the action.
            let turn = Double(i) * 2.399963, reach = node.kind == .action ? 0 : (node.kind == .off ? 90 : 150) + Double(i) * 9
            let at = CGPoint(x: home.x + cos(turn) * reach, y: home.y + sin(turn) * reach * 1.25)
            bubbles.append(Bubble(node: node, at: at, radius: r, goal: r, scale: calm ? 1 : 0, delay: Double(i) * 0.035, phase: Double(i) * 1.7))
        }
        if calm { bubbles.removeAll(where: \.leaving); for i in bubbles.indices { bubbles[i].radius = bubbles[i].goal; bubbles[i].scale = 1 } }
        if first || calm { for _ in 0..<700 { step(1 / 60, drift: false) }; for i in bubbles.indices { bubbles[i].velocity = .zero } }
    }

    var home: CGPoint { CGPoint(x: area.width / 2, y: (area.height - floor) * 0.46) }

    /// Area follows the number of accounts, scaled so the bubbles fill the screen whether there are 60 or 6,000.
    private func sizes(_ list: [BubbleNode]) -> [String: CGFloat] {
        guard !list.isEmpty else { return [:] }
        let room = area.width * (area.height - floor * 0.5) * 0.68, small: CGFloat = 35, big = min(86, area.width * 0.22)
        func radius(_ n: BubbleNode, _ s: CGFloat) -> CGFloat { n.kind == .action ? 56 : min(big, max(small, s * CGFloat(n.weight.squareRoot()))) }
        var low: CGFloat = 0, high: CGFloat = 200
        for _ in 0..<30 { let s = (low + high) / 2; if list.reduce(0, { $0 + .pi * pow(radius($1, s), 2) }) > room { high = s } else { low = s } }
        return Dictionary(list.map { ($0.id, radius($0, low)) }, uniquingKeysWith: { a, _ in a })
    }

    // MARK: Motion

    private func step(_ dt: Double, drift: Bool) {
        var before = bubbles.map(\.at)
        for i in bubbles.indices {
            var b = bubbles[i]
            if let held, held.id == b.id { b.at.x += (held.at.x - b.at.x) * 0.35; b.at.y += (held.at.y - b.at.y) * 0.35; bubbles[i] = b; continue }
            let pull: CGFloat = b.node.kind == .action ? 16 : b.node.kind == .off ? 2.2 : 0.55
            var ax = (home.x - b.at.x) * pull * 0.8, ay = (home.y - b.at.y) * pull
            if drift { ax += cos(clock * 0.55 + b.phase) * 9; ay += sin(clock * 0.45 + b.phase * 1.3) * 9 }
            let keep = CGFloat(pow(0.08, dt))
            b.velocity.dx = (b.velocity.dx + ax * dt) * keep; b.velocity.dy = (b.velocity.dy + ay * dt) * keep
            b.at.x += b.velocity.dx * dt; b.at.y += b.velocity.dy * dt
            bubbles[i] = b
        }
        for _ in 0..<8 { settle() }
        for i in bubbles.indices {
            bubbles[i].velocity = CGVector(dx: ((bubbles[i].at.x - before[i].x) / dt).clamped(900), dy: ((bubbles[i].at.y - before[i].y) / dt).clamped(900))
        }
        before.removeAll()
    }

    private func settle() {
        for i in bubbles.indices {
            for j in bubbles.indices where j > i {
                let dx = bubbles[j].at.x - bubbles[i].at.x, dy = bubbles[j].at.y - bubbles[i].at.y
                let gap = max(0.01, (dx * dx + dy * dy).squareRoot()), need = bubbles[i].radius + bubbles[j].radius + 4
                guard gap < need else { continue }
                let push = (need - gap) * 0.5 * firmness(i) * firmness(j), ux = dx / gap, uy = dy / gap
                let a = mass(bubbles[j]) / (mass(bubbles[i]) + mass(bubbles[j])) * 2
                bubbles[i].at.x -= ux * push * a; bubbles[i].at.y -= uy * push * a
                bubbles[j].at.x += ux * push * (2 - a); bubbles[j].at.y += uy * push * (2 - a)
            }
            // Bubbles may slip a little past the sides, and under the tab bar, but their words stay clear.
            let r = bubbles[i].radius, slip: CGFloat = r > 58 ? 14 : 2
            bubbles[i].at.x = min(max(bubbles[i].at.x, r - slip), area.width - r + slip)
            bubbles[i].at.y = min(max(bubbles[i].at.y, r), max(r, area.height - floor - 40))
        }
    }
    /// Far from the middle, the action glides past the others so it can always get home. Near it, it pushes them aside again.
    private func firmness(_ i: Int) -> CGFloat {
        let b = bubbles[i]
        guard b.node.kind == .action, held?.id != b.id else { return 1 }
        return min(1, max(0, (80 - hypot(b.at.x - home.x, b.at.y - home.y)) / 50))
    }
    private func mass(_ b: Bubble) -> CGFloat { held?.id == b.id ? 40 : b.node.kind == .action ? 30 : 1 }

    private func grow(_ dt: Double) {
        for i in bubbles.indices {
            bubbles[i].delay -= dt
            let rate = CGFloat(1 - pow(0.0008, dt))
            bubbles[i].radius += (bubbles[i].goal - bubbles[i].radius) * rate
            if bubbles[i].leaving { bubbles[i].scale += (0 - bubbles[i].scale) * rate } else if bubbles[i].delay <= 0 { bubbles[i].scale += (1 - bubbles[i].scale) * rate }
        }
        bubbles.removeAll { $0.leaving && $0.scale < 0.03 }
    }
}

private extension CGFloat { func clamped(_ limit: CGFloat) -> CGFloat { Swift.min(limit, Swift.max(-limit, self)) } }
