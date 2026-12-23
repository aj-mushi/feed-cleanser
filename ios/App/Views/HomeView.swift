import SwiftUI

struct HomeView: View {
    @Binding var session: Session?
    @Environment(FeedStore.self) private var store
    @Environment(\.colorScheme) private var scheme
    @AppStorage("look") private var look = "auto"
    @State private var topic: String?
    @State private var profile = false
    @State private var asking = false
    @State private var said = ""
    @Namespace private var glide

    var body: some View {
        GeometryReader { screen in
            VStack(alignment: .leading, spacing: 10) {
                header.padding(.horizontal, 20)
                platforms.padding(.horizontal, 14)
                BubbleField(nodes: nodes, floor: screen.safeAreaInsets.bottom, tap: open)
                    .ignoresSafeArea(edges: .bottom)
            }
            .padding(.top, 8)
        }
        .overlay(alignment: .bottom) { readPill.padding(.bottom, 10) }
        .background(Color(.mist).ignoresSafeArea())
        .onChange(of: store.platform) { if let topic, store.members(of: topic).isEmpty { self.topic = nil } }
        .onChange(of: session == nil) { if let topic, store.members(of: topic).isEmpty { self.topic = nil } }
        .onChange(of: store.phase) { topic = nil }
        .overlay { if store.phase == .loading { ProgressView("Opening your feed").padding(28).background(Color(.card), in: .rect(cornerRadius: 28)) } }
        .sheet(isPresented: $profile) { ProfileView() }
        .alert(said, isPresented: .init(get: { !said.isEmpty }, set: { if !$0 { said = "" } })) { Button("OK") {} }
        .sensoryFeedback(.impact(flexibility: .soft), trigger: topic)
    }

    /// Says what leaves the iPhone before anything does.
    @ViewBuilder private var readPill: some View {
        let n = store.unread.count
        if let r = store.reading {
            Button { store.stopReading() } label: { HStack(spacing: 8) { ProgressView(value: Double(r.done), total: Double(max(1, r.total))).frame(width: 54); Text("\(r.done.formatted()) of \(r.total.formatted())").monospacedDigit(); Image(systemName: "stop.fill") }.font(.footnote.weight(.semibold)).padding(.horizontal, 6).padding(.vertical, 5) }
                .buttonStyle(.glass).accessibilityLabel("Reading, \(r.done) of \(r.total). Stop")
        } else if n > 0 && topic == nil {
            Button { asking = true } label: { Label("\(n.formatted()) to read", systemImage: "sparkles").font(.footnote.weight(.semibold)).padding(.horizontal, 6).padding(.vertical, 5) }
                .buttonStyle(.glass).accessibilityIdentifier("read")
                .confirmationDialog("Read \(n.formatted()) accounts?", isPresented: $asking, titleVisibility: .visible) { Button("Read them") { Task { said = await store.readAll() } } } message: { Text("Usernames and display names go to Groq, the AI service, to work out what each account posts. Nothing else is sent.") }
        }
    }

    private var header: some View {
        HStack(alignment: .top) {
            VStack(alignment: .leading, spacing: 0) {
                if let topic {
                    Text(tight: BubbleField.short(topic), -1.2).font(.display(28)).minimumScaleFactor(0.6).lineLimit(1).frame(height: 48)
                    Text(count(topic)).font(.subheadline.weight(.semibold)).fontWeight(.medium).foregroundStyle(Color(.quiet))
                } else {
                    let t = store.tally
                    Text(tight: t.enough ? "\(t.score ?? 0)%" : "–", -2.4).font(.display(48)).contentTransition(.numericText()).frame(height: 48)
                        .accessibilityIdentifier("score")
                    Text(t.enough ? "of your feed fits you" : "Not enough read yet").font(.subheadline.weight(.semibold)).fontWeight(.medium).foregroundStyle(Color(.quiet))
                }
            }
            .foregroundStyle(Color(.ink)).dynamicTypeSize(...DynamicTypeSize.accessibility1).accessibilityElement(children: .combine)
            Spacer()
            if topic != nil { RoundGlassButton(label: "All topics", symbol: "xmark") { topic = nil } }
            else {
                GlassEffectContainer(spacing: 10) {
                    HStack(spacing: 10) {
                        RoundGlassButton(label: scheme == .dark ? "Light mode" : "Dark mode", symbol: scheme == .dark ? "moon" : "sun.max") { look = scheme == .dark ? "light" : "dark" }
                        RoundGlassButton(label: "Profile", symbol: store.isLive ? "person.fill" : "person") { profile = true }
                    }
                }
            }
        }
    }

    private static let most = 24
    private func count(_ topic: String) -> String { let n = store.members(of: topic).count; return n > Self.most ? "\(Self.most) of \(n.formatted()) shown" : "\(n) in your feed" }

    private var platforms: some View {
        HStack(spacing: 6) {
            platformButton(nil, "All platforms") { Image(systemName: "square.grid.2x2.fill").font(.system(size: 17)) }
            ForEach(Platform.allCases) { p in platformButton(p, p.name) { Image(p.logo).resizable().frame(width: 24, height: 24) } }
        }
    }
    private func platformButton(_ p: Platform?, _ name: String, @ViewBuilder icon: () -> some View) -> some View {
        let on = store.platform == p
        return Button { withAnimation(.snappy) { store.platform = p } } label: {
            icon().frame(width: 44, height: 44).foregroundStyle(on ? Color(.mist) : Color(.ink))
                .background { if on { Circle().fill(Color(.ink)).matchedGeometryEffect(id: "on", in: glide) } }.contentShape(.circle)
        }
        .buttonStyle(.plain).accessibilityLabel(name).accessibilityAddTraits(on ? .isSelected : [])
    }

    // MARK: Bubbles

    private var waiting: [Account] { topic.map { t in store.pending.filter { store.group($0) == t } } ?? store.offTopic }

    private var nodes: [BubbleNode] {
        var out: [BubbleNode] = []
        if !waiting.isEmpty { out.append(.init(id: "clean", title: "Clean", count: nil, kind: .action, weight: 0)) }
        if let topic {
            out += store.members(of: topic).prefix(Self.most).map { .init(id: $0.id, title: $0.name, count: nil, kind: kind(store.judge($0).verdict), weight: 1) }
            return out
        }
        let all = store.groups, shown = all.count > 14 ? Array(all.prefix(13)) : all
        out += shown.map { .init(id: $0.name, title: $0.name, count: $0.list.count, kind: kind(ofTopic: $0.name), weight: Double($0.list.count)) }
            .sorted { rank($0.kind) < rank($1.kind) }
        let rest = all.dropFirst(shown.count).reduce(0) { $0 + $1.list.count }
        if rest > 0 { out.append(.init(id: "other", title: "Other", count: rest, kind: .neutral, weight: Double(rest))) }
        return out
    }
    private func rank(_ k: BubbleNode.Kind) -> Int { switch k { case .action: 0; case .off: 1; case .fits: 2; case .neutral: 3 } }
    private func kind(ofTopic t: String) -> BubbleNode.Kind { let w = store.weights[t] ?? 0; return w > 0 ? .fits : w < 0 ? .off : .neutral }
    private func kind(_ v: Verdict) -> BubbleNode.Kind { switch v { case .off: .off; case .fits, .kept: .fits; default: .neutral } }

    private func open(_ node: BubbleNode) {
        if node.kind == .action { session = Session(ids: waiting.prefix(10).map(\.id)) }
        else if topic != nil { session = Session(ids: [node.id]) }
        else if node.id != "other" { topic = node.id }
    }
}

/// Content layer: the feed itself, as bubbles. Never glass.
struct BubbleField: View {
    var nodes: [BubbleNode], floor: CGFloat
    var tap: (BubbleNode) -> Void
    @State private var engine = BubbleEngine()
    @Environment(\.accessibilityReduceMotion) private var calm
    @Environment(\.scenePhase) private var phase

    var body: some View {
        GeometryReader { geo in
            TimelineView(.animation(minimumInterval: 1 / 60, paused: calm || phase != .active)) { time in
                ZStack {
                    ForEach(engine.frame(at: time.date, nodes: nodes, in: geo.size, floor: floor, calm: calm)) { b in
                        BubbleView(node: b.node, radius: b.radius)
                            .scaleEffect(b.scale).position(b.at).zIndex(b.node.kind == .action ? 1 : 0)
                            .onTapGesture { tap(b.node) }
                            .gesture(DragGesture(minimumDistance: 8, coordinateSpace: .named("field")).onChanged { engine.grab(b.id, $0.location) }.onEnded { engine.drop(b.id, $0.velocity) }, isEnabled: !calm)
                            .accessibilityElement(children: .ignore).accessibilityLabel(label(b.node)).accessibilityAddTraits(.isButton)
                            .accessibilityAction { tap(b.node) }.accessibilityIdentifier("bubble-" + b.id)
                    }
                }
                .frame(width: geo.size.width, height: geo.size.height)
            }
            .coordinateSpace(.named("field"))
        }
    }
    private func label(_ n: BubbleNode) -> String {
        guard n.kind != .action else { return "Clean" }
        let side = n.kind == .off ? ", off-topic" : n.kind == .fits ? ", fits you" : ""
        return n.title + (n.count.map { ", \($0) accounts" } ?? "") + side
    }
    static func short(_ t: String) -> String {
        ["Data & analytics": "Data", "Technology": "Tech", "Programming": "Code", "Other sports": "Sports", "Film & TV": "Film", "Comedy & memes": "Comedy", "Art & design": "Art", "Photography": "Photos",
         "Fashion & beauty": "Fashion", "Shopping & promos": "Shopping"][t] ?? t
    }
}

private struct BubbleView: View {
    var node: BubbleNode, radius: CGFloat
    var body: some View {
        VStack(spacing: 1) {
            if node.kind == .action {
                Image(systemName: "play.fill").font(.system(size: 34)).padding(.bottom, 2)
                Text("Clean").font(.subheadline.weight(.semibold))
            } else {
                if let count = node.count { Text(count, format: .number.notation(.compactName)).font(.display(radius > 46 ? 19 : 16, relativeTo: .title3)).contentTransition(.numericText()) }
                Text(BubbleField.short(node.title)).font(radius > 46 ? .footnote : .caption).fontWeight(.medium).lineLimit(node.count == nil ? 2 : 1).multilineTextAlignment(.center).minimumScaleFactor(0.7)
            }
        }
        .dynamicTypeSize(...DynamicTypeSize.xxLarge)
        .padding(6).frame(width: radius * 2, height: radius * 2)
        .foregroundStyle(node.kind == .action ? .white : Color(.ink))
        .background(fill, in: .circle).contentShape(.circle)
    }
    private var fill: Color { switch node.kind { case .action: Color(.signal); case .off: Color(.lilac); case .fits: Color(.card); case .neutral: Color(.soft) } }
}
