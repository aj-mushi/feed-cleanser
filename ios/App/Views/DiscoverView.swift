import SwiftUI

struct Suggestion: Codable, Identifiable, Equatable {
    var p: String, h: String; var n: String?, y: String?, s: String?; var t: [String]?
    var id: String { p + ":" + h.lowercased() }
    var platform: Platform { Platform(rawValue: p) ?? .ig }
}

struct DiscoverView: View {
    @Environment(FeedStore.self) private var store
    @State private var topic: String?
    @State private var platform = Platform.ig
    @State private var busy = false
    @State private var note: String?

    var body: some View {
        let light = store.wanted, pick = topic ?? light.first?.name
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 26) {
                    if let first = light.first {
                        VStack(alignment: .leading, spacing: 4) { Text("You’re light on").font(.subheadline.weight(.semibold)).fontWeight(.medium).foregroundStyle(Color(.quiet)); Text(tight: BubbleField.short(first.name), -1).font(.display(32)).lineLimit(1).minimumScaleFactor(0.6) }.padding(.horizontal, 20).accessibilityElement(children: .combine)
                        topics(light, pick)
                        if let pick { finder(pick) }
                    } else { ContentUnavailableView("No topics set to More", systemImage: "slider.horizontal.3", description: Text("Set some in the web app first.")) }
                    let cards = store.suggestions.filter { pick == nil || ($0.t ?? []).contains(pick!) }
                    if !cards.isEmpty { VStack(spacing: 12) { ForEach(cards) { card($0) } }.padding(.horizontal, 16) }
                    fans(pick)
                }
                .padding(.vertical, 8).foregroundStyle(Color(.ink))
            }
            .background(Color(.mist).ignoresSafeArea()).navigationTitle("Discover").navigationBarTitleDisplayMode(.inline)
        }
        .animation(.snappy, value: store.suggestions).animation(.snappy, value: topic)
    }

    /// Bigger means you follow more of it.
    private func topics(_ l: [(name: String, count: Int)], _ pick: String?) -> some View {
        let top = Double(max(1, l.map(\.count).max() ?? 1))
        return ScrollView(.horizontal) {
            HStack(spacing: 6) {
                ForEach(l, id: \.name) { t in
                    let on = t.name == pick, size = 82 + 46 * (Double(t.count) / top).squareRoot()
                    Button { topic = t.name; note = nil } label: {
                        VStack(spacing: 1) { Text(t.count, format: .number).font(.display(18, relativeTo: .title3)); Text(BubbleField.short(t.name)).font(.footnote).fontWeight(.medium).lineLimit(1).minimumScaleFactor(0.7) }
                            .padding(6).frame(width: size, height: size).foregroundStyle(on ? .white : Color(.ink)).background(on ? Color(.signal) : Color(.card), in: .circle).contentShape(.circle)
                    }
                    .buttonStyle(.plain).accessibilityLabel("\(t.name), you follow \(t.count)").accessibilityAddTraits(on ? .isSelected : [])
                }
            }
            .padding(.horizontal, 16).dynamicTypeSize(...DynamicTypeSize.xxLarge)
        }
        .scrollIndicators(.hidden)
    }

    private func finder(_ pick: String) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(spacing: 4) {
                ForEach(Platform.allCases) { p in
                    Button { platform = p } label: { Image(p.logo).resizable().frame(width: 24, height: 24).frame(width: 44, height: 44).foregroundStyle(p == platform ? Color(.mist) : Color(.ink)).background(p == platform ? Color(.ink) : .clear, in: .circle).contentShape(.circle) }
                        .buttonStyle(.plain).accessibilityLabel(p.name).accessibilityAddTraits(p == platform ? .isSelected : [])
                }
                Spacer()
                Button { Task { await find(pick) } } label: { HStack(spacing: 7) { if busy { ProgressView() } else { Image(systemName: "sparkles") }; Text("Find") }.font(.subheadline.weight(.semibold)).padding(.horizontal, 8).padding(.vertical, 5) }
                    .buttonStyle(.glassProminent).tint(Color(.signal)).foregroundStyle(.white).disabled(busy || !store.isLive).accessibilityLabel("Find \(pick) accounts on \(platform.name)")
            }
            Text(note ?? (store.isLive ? "The AI service, Groq, gets the topics and platform, plus usernames it already suggested. Not your list." : "These are invented examples. Sign in to find real accounts.")).font(.footnote).foregroundStyle(Color(.quiet))
        }
        .padding(.horizontal, 16)
    }
    private func find(_ t: String) async { busy = true; note = nil; note = await store.find(t, platform); busy = false }

    private func card(_ s: Suggestion) -> some View {
        HStack(alignment: .top, spacing: 14) {
            Text(String((s.n ?? s.h).filter(\.isLetter).prefix(2))).font(.display(16, relativeTo: .headline)).frame(width: 52, height: 52).background(Color(.lilac), in: .circle).accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 3) {
                Text(s.n ?? s.h).font(.subheadline.weight(.semibold))
                HStack(spacing: 5) { Image(s.platform.logo).resizable().frame(width: 16, height: 16); Text(s.h).lineLimit(1) }.font(.footnote).foregroundStyle(Color(.quiet))
                if let y = s.y, !y.isEmpty { Text(y).font(.footnote).padding(.top, 3) }
            }
            Spacer(minLength: 0)
            VStack(spacing: 4) {
                if store.isLive, let url = s.platform.page(s.h) { Link(destination: url) { Image(systemName: "arrow.up.right").frame(width: 44, height: 44).background(Color(.mist), in: .circle) }.accessibilityLabel("Open profile") }
                Button { store.dismiss(s) } label: { Image(systemName: "xmark").frame(width: 44, height: 44) }.foregroundStyle(Color(.quiet)).accessibilityLabel("Not for me")
            }
            .font(.body.weight(.semibold))
        }
        .padding(16).background(Color(.card), in: .rect(cornerRadius: 28, style: .continuous)).accessibilityElement(children: .contain)
    }
    @ViewBuilder private func fans(_ pick: String?) -> some View {
        let l = store.fansWhoFit.filter { pick == nil || $0.topics.contains(pick!) }.prefix(30)
        if !l.isEmpty {
            VStack(alignment: .leading, spacing: 12) {
                Text("They already follow you").font(.subheadline.weight(.semibold))
                ForEach(l) { a in
                    HStack(spacing: 12) {
                        Text(a.initials).font(.display(16, relativeTo: .headline)).frame(width: 44, height: 44).background(Color(.soft), in: .circle).accessibilityHidden(true)
                        VStack(alignment: .leading) { Text(a.name).font(.subheadline.weight(.semibold)); Text(a.h).font(.footnote).foregroundStyle(Color(.quiet)) }.lineLimit(1); Spacer()
                        if let url = a.platform.page(a.h) { Link(destination: url) { Image(systemName: "arrow.up.right").frame(width: 44, height: 44) }.accessibilityLabel("Open profile") }
                    }
                }
            }.padding(.horizontal, 20)
        }
    }
}
