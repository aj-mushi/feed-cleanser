import SwiftUI

/// One account at a time. Swipe left to queue, right to keep, up to protect, down to skip.
struct CleanSessionView: View {
    enum Move: CaseIterable { case queue, skip, protect, keep }
    @State var ids: [String]
    @Environment(FeedStore.self) private var store
    @Environment(\.dismiss) private var dismiss
    @Environment(\.accessibilityReduceMotion) private var calm
    @State private var index = 0
    @State private var offset = CGSize.zero
    @State private var lift = 0.0
    @State private var busy = false
    @State private var log: [Move] = []
    @State private var correcting: Account?

    private var current: Account? { index < ids.count ? store.account(ids[index]) : nil }

    var body: some View {
        VStack(spacing: 14) {
            topBar
            ZStack {
                if let current {
                    GeometryReader { geo in
                        ZStack {
                            ForEach(stack.reversed()) { a in
                                let top = a.id == current.id
                                AccountCard(account: a, judgement: store.judge(a), evidence: Rules.evidence(a), link: store.isLive ? a.platform.page(a.h) : nil)
                                    .scaleEffect(top ? 1 : 0.94 + 0.06 * lift).offset(top ? offset : .zero)
                                    .rotationEffect(.degrees(top ? offset.width / 26 : 0), anchor: .bottom)
                                    .accessibilityHidden(!top)
                            }
                        }
                        .gesture(drag(geo.size))
                        .overlay(alignment: .bottom) { actions(geo.size).padding(12) }
                    }
                } else { done }
            }
        }
        .padding(.horizontal, 16).padding(.bottom, 4).padding(.top, 6)
        .background(Color(.mist).ignoresSafeArea())
        .sensoryFeedback(.impact(weight: .medium), trigger: log.count)
        .sheet(item: $correcting) { TopicPicker(account: $0) }
    }

    private var stack: [Account] { ids[index...].prefix(2).compactMap(store.account) }

    private var topBar: some View {
        HStack(spacing: 14) {
            RoundGlassButton(label: "Close", symbol: "xmark") { dismiss() }
            HStack(spacing: 4) {
                ForEach(ids.indices, id: \.self) { i in Capsule().fill(i < index ? Color(.signal) : Color(.soft)).frame(height: 4) }
            }
            .accessibilityElement(children: .ignore).accessibilityLabel("\(index) of \(ids.count) reviewed").accessibilityIdentifier("progress")
            RoundGlassButton(label: "Undo", symbol: "arrow.uturn.backward", action: undo).disabled(index == 0 || busy).opacity(index == 0 ? 0.4 : 1)
        }
    }

    // MARK: Functional layer

    /// One clear Liquid Glass bar floating over the coloured card.
    private func actions(_ size: CGSize) -> some View {
        let style = current.map { CardStyle(store.judge($0).verdict) } ?? CardStyle(.off)
        return HStack(spacing: 0) {
            action("Queue", "person.badge.minus") { go(.queue, size) }
            action("Skip", "forward.end") { go(.skip, size) }
            action("Protect", "checkmark.shield") { go(.protect, size) }
            action("Topic", "tag") { correcting = current }
            action("Keep", "checkmark") { go(.keep, size) }
        }
        .padding(.horizontal, 8).padding(.vertical, 6)
        .foregroundStyle(style.ink)
        .glassEffect(.clear.interactive(), in: .capsule)
        .dynamicTypeSize(...DynamicTypeSize.xLarge)
    }
    private func action(_ name: String, _ symbol: String, _ run: @escaping () -> Void) -> some View {
        Button(action: run) {
            VStack(spacing: 5) { Image(systemName: symbol).font(.system(size: 24, weight: .semibold)).frame(height: 28); Text(name).font(.caption).fontWeight(.semibold) }
                .frame(maxWidth: .infinity, minHeight: 64).contentShape(.rect)
        }
        .buttonStyle(.plain).accessibilityIdentifier("action-" + name)
    }

    // MARK: Moves

    private func drag(_ size: CGSize) -> some Gesture {
        DragGesture(minimumDistance: 12).onChanged { v in
            guard !busy else { return }
            offset = v.translation; lift = min(1, hypot(v.translation.width, v.translation.height) / 220)
        }.onEnded { v in
            guard !busy else { return }
            let x = v.predictedEndTranslation.width, y = v.predictedEndTranslation.height
            if max(abs(x), abs(y)) < 170 { withAnimation(.spring(response: 0.4, dampingFraction: 0.7)) { offset = .zero; lift = 0 } }
            else if abs(x) > abs(y) { go(x < 0 ? .queue : .keep, size) } else { go(y < 0 ? .protect : .skip, size) }
        }
    }

    private func go(_ move: Move, _ size: CGSize) {
        guard !busy, let id = current?.id else { return }
        busy = true
        let finish = {
            switch move { case .queue: store.decide(id, .queue); case .keep: store.decide(id, .keep); case .protect: store.decide(id, .protect); case .skip: break }
            log.append(move); offset = .zero; lift = 0; index += 1; busy = false
        }
        if calm { withAnimation(.easeInOut(duration: 0.2)) { finish() }; return }
        let far: CGSize = switch move { case .queue: .init(width: -size.width * 1.4, height: offset.height); case .keep: .init(width: size.width * 1.4, height: offset.height); case .protect: .init(width: offset.width, height: -size.height * 1.3); case .skip: .init(width: offset.width, height: size.height * 1.3) }
        withAnimation(.easeIn(duration: 0.26), completionCriteria: .logicallyComplete) { offset = far; lift = 1 } completion: { finish() }
    }
    private func undo() {
        guard index > 0, let move = log.popLast() else { return }
        withAnimation(.spring(response: 0.42, dampingFraction: 0.8)) { if move != .skip { store.undo() }; index -= 1 }
    }

    // MARK: Finished

    private var done: some View {
        VStack(spacing: 18) {
            Image(systemName: "checkmark").font(.system(size: 52, weight: .bold)).foregroundStyle(.white).frame(width: 120, height: 120).background(Color(.signal), in: .circle).symbolEffect(.bounce, value: index)
            Text("Done").font(.display(40))
            HStack(spacing: 22) {
                total(.queue, "person.badge.minus", "queued"); total(.keep, "checkmark", "kept"); total(.protect, "checkmark.shield", "protected")
            }
            Text(store.isLive ? "Not saved yet. Your list and your platforms have not changed." : "Nothing has changed on any platform yet.").font(.subheadline).foregroundStyle(Color(.quiet)).multilineTextAlignment(.center)
            Button { dismiss() } label: { Text("Finish").font(.headline).padding(.horizontal, 18).padding(.vertical, 6) }
                .buttonStyle(.glassProminent).tint(Color(.signal)).foregroundStyle(.white).padding(.top, 6)
        }
        .foregroundStyle(Color(.ink)).frame(maxWidth: .infinity, maxHeight: .infinity).transition(.scale(scale: 0.9).combined(with: .opacity))
    }
    private func total(_ m: Move, _ symbol: String, _ word: String) -> some View {
        let n = log.filter { $0 == m }.count
        return VStack(spacing: 4) { Image(systemName: symbol).font(.title3); Text(n, format: .number).font(.display(24, relativeTo: .title2)) }
            .accessibilityElement(children: .ignore).accessibilityLabel("\(n) \(word)")
    }
}

/// Content layer: colour says what the account is, so the glass above it has something to bend.
struct CardStyle {
    var base: Color, rings: [Color], low: [Color], ink: Color
    init(_ v: Verdict) {
        switch v {
        case .off:
            base = Color(.signal); ink = .white
            rings = [Color(red: 0.522, green: 0.275, blue: 1), Color(red: 0.573, green: 0.349, blue: 1), Color(red: 0.635, green: 0.435, blue: 1)]
            low = [Color(red: 0.424, green: 0.149, blue: 0.941), Color(red: 0.353, green: 0.09, blue: 0.859), Color(red: 0.282, green: 0.051, blue: 0.745)]
        default:
            base = v == .fits || v == .kept ? Color(.card) : Color(.soft); ink = Color(.ink)
            rings = [Color(.lilac).opacity(0.25), Color(.lilac).opacity(0.4), Color(.lilac).opacity(0.7)]
            low = [Color(.lilac).opacity(0.35), Color(.lilac).opacity(0.5), Color(.lilac).opacity(0.7)]
        }
    }
}

struct AccountCard: View {
    var account: Account, judgement: Judgement, evidence: Evidence, link: URL?
    var body: some View {
        let style = CardStyle(judgement.verdict)
        GeometryReader { geo in
            let w = geo.size.width, h = geo.size.height
            ZStack(alignment: .bottomLeading) {
                ring(style.rings, [272, 202, 132], w, .init(x: w / 2, y: h * 0.32))
                ring(style.low, [300, 225, 150], w, .init(x: w * 0.8, y: h * 1.19))
                Text(tight: account.initials, -6).font(.display(132)).position(x: w / 2, y: h * 0.32).accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 5) {
                    Text(tight: account.name, -0.7).font(.display(34)).lineLimit(2).minimumScaleFactor(0.6).accessibilityIdentifier("card-name")
                    HStack(spacing: 6) { Image(account.platform.logo).resizable().frame(width: 21, height: 21); 
                        // Only real accounts can be opened. The sample ones are invented.
                        if let link { Link(destination: link) { HStack(spacing: 5) { Text(account.h); Image(systemName: "arrow.up.right").font(.footnote.weight(.semibold)) } } } else { Text(account.h) }
                    }.font(.body).lineLimit(1)
                    Label(reason, systemImage: symbol).font(.headline).padding(.top, 9)
                    Label(evidence.label, systemImage: evidence == .you ? "person.fill.checkmark" : "sparkles").font(.subheadline)
                }
                .labelStyle(TightLabel()).padding(.horizontal, 24).padding(.bottom, 116)
            }
            .frame(width: w, height: h).foregroundStyle(style.ink)
        }
        .background(style.base).clipShape(.rect(cornerRadius: 40, style: .continuous))
        .dynamicTypeSize(...DynamicTypeSize.accessibility1)
        .accessibilityElement(children: link == nil ? .combine : .contain)
    }
    private func ring(_ c: [Color], _ r: [CGFloat], _ w: CGFloat, _ at: CGPoint) -> some View {
        ForEach(0..<3, id: \.self) { i in Circle().fill(c[i]).frame(width: r[i] * 2 * w / 358, height: r[i] * 2 * w / 358).position(at) }.accessibilityHidden(true)
    }
    private var reason: String {
        switch judgement.verdict {
        case .off: judgement.down.joined(separator: " and ") + ", you want less"
        case .fits: judgement.up.joined(separator: " and ") + ", you want more"
        case .kept: account.pr == 1 ? "Protected" : "Kept"
        case .person: "Someone you know"
        case .neutral: account.topics.first ?? ""
        case .unread: "Not read yet"
        case .unsure: judgement.up.isEmpty ? "Not enough to go on" : "Mixed: " + account.topics.joined(separator: ", ")
        case .gone: "Unfollowed"
        }
    }
    private var symbol: String { switch judgement.verdict { case .off: "arrow.down.right"; case .fits: "arrow.up.right"; case .kept: "checkmark"; case .person: "person.fill"; default: "questionmark.circle" } }
}
private struct TightLabel: LabelStyle { func makeBody(configuration: Configuration) -> some View { HStack(spacing: 7) { configuration.icon; configuration.title } } }

/// A system sheet, which is Liquid Glass already.
struct TopicPicker: View {
    var account: Account
    @Environment(FeedStore.self) private var store
    @Environment(\.dismiss) private var dismiss
    @State private var picked: [String] = []
    var body: some View {
        NavigationStack {
            List(store.topics, id: \.self) { t in
                Button { if let i = picked.firstIndex(of: t) { picked.remove(at: i) } else if picked.count < 3 { picked.append(t) } } label: {
                    HStack { Text(t).foregroundStyle(Color(.ink)); Spacer(); if picked.contains(t) { Image(systemName: "checkmark").fontWeight(.semibold) } }.contentShape(.rect)
                }
                .buttonStyle(.plain).accessibilityAddTraits(picked.contains(t) ? .isSelected : [])
            }
            .navigationTitle("Up to three topics").navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel", systemImage: "xmark") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) { Button("Save", systemImage: "checkmark") { store.correct(account.id, topics: picked); dismiss() }.disabled(picked.isEmpty) }
            }
        }
        .presentationDetents([.medium, .large]).onAppear { picked = account.topics }
    }
}
