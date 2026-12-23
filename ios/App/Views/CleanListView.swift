import SwiftUI

struct CleanListView: View {
    enum Pile: String, CaseIterable { case review = "Review", queue = "Queue", kept = "Kept" }
    @Binding var session: Session?
    @Environment(FeedStore.self) private var store
    @State private var pile = Pile.review

    var body: some View {
        NavigationStack {
            List {
                Section {
                    ForEach(rows) { a in row(a) }
                } header: {
                    Picker("Show", selection: $pile) { ForEach(Pile.allCases, id: \.self) { Text("\($0.rawValue) \(count($0))").tag($0) } }.pickerStyle(.segmented).textCase(nil).listRowInsets(.init(top: 4, leading: 0, bottom: 12, trailing: 0))
                } footer: { if pile == .queue && !rows.isEmpty { Text("Unfollow each one in its app, then tick it here.") } }
            }
            .overlay { if rows.isEmpty { ContentUnavailableView(pile == .review ? "All reviewed" : "Nothing here yet", systemImage: pile == .review ? "checkmark.circle" : "tray") } }
            .scrollContentBackground(.hidden).background(Color(.mist).ignoresSafeArea())
            .navigationTitle("Clean").toolbarTitleDisplayMode(.inlineLarge)
            .toolbar {
                if !store.pending.isEmpty {
                    ToolbarItem(placement: .topBarTrailing) {
                        Button("Start", systemImage: "play.fill") { session = Session(ids: store.pending.prefix(10).map(\.id)) }.buttonStyle(.glassProminent).tint(Color(.signal))
                    }
                }
            }
        }
    }
    private var rows: [Account] { list(pile) }
    private func list(_ p: Pile) -> [Account] { switch p { case .review: store.pending; case .queue: store.queue; case .kept: store.kept } }
    private func count(_ p: Pile) -> Int { list(p).count }

    @ViewBuilder private func row(_ a: Account) -> some View {
        HStack(spacing: 14) {
            Text(a.initials).font(.display(17, relativeTo: .headline)).frame(width: 46, height: 46).background(store.judge(a).verdict == .off ? Color(.lilac) : Color(.soft), in: .circle).accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 2) {
                Text(a.name).font(.subheadline.weight(.semibold))
                HStack(spacing: 5) { Image(a.platform.logo).resizable().frame(width: 16, height: 16); Text(a.h).lineLimit(1) }.font(.footnote).foregroundStyle(Color(.quiet))
            }
            Spacer(minLength: 0)
            if pile == .queue { Button { withAnimation { store.decide(a.id, .done) } } label: { Image(systemName: "circle").font(.title2).frame(width: 44, height: 44) }.buttonStyle(.borderless).accessibilityLabel("Unfollowed") }
        }
        .contentShape(.rect).listRowBackground(Color(.card))
        .onTapGesture { if pile == .review { session = Session(ids: [a.id]) } }
        .swipeActions {
            if pile == .review { Button("Queue", systemImage: "person.badge.minus") { store.decide(a.id, .queue) }.tint(Color(.signal)) }
            else { Button("Put back", systemImage: "arrow.uturn.backward") { store.decide(a.id, .clear) }.tint(.gray) }
        }
    }
}

struct InsightsView: View {
    @Environment(FeedStore.self) private var store
    var body: some View {
        let t = store.tally
        NavigationStack {
            ScrollView {
                VStack(spacing: 32) {
                    ZStack {
                        Circle().stroke(Color(.soft), lineWidth: 20)
                        Circle().trim(from: 0, to: Double(t.score ?? 0) / 100).stroke(Color(.signal), style: .init(lineWidth: 20, lineCap: .round)).rotationEffect(.degrees(-90))
                        VStack(spacing: 2) { Text(tight: t.enough ? "\(t.score ?? 0)%" : "–", -1.5).font(.display(46)); Text("fits you").font(.footnote).foregroundStyle(Color(.quiet)) }
                    }
                    .frame(width: 200, height: 200).padding(.top, 16).accessibilityElement(children: .combine)
                    VStack(spacing: 18) {
                        bar("Fits", "checkmark.circle.fill", t[.fits] + t[.kept], t.pool, Color(.good))
                        bar("Off-topic", "arrow.down.right", t[.off], t.pool, .accentColor)
                        bar("Not sure", "questionmark.circle.fill", t[.unsure], t.pool, Color(.warn))
                    }
                    platforms
                }
                .padding(.horizontal, 20).padding(.bottom, 24).foregroundStyle(Color(.ink))
            }
            .background(Color(.mist).ignoresSafeArea()).navigationTitle("Insights").toolbarTitleDisplayMode(.inlineLarge)
        }
    }
    private func bar(_ name: String, _ symbol: String, _ n: Int, _ of: Int, _ c: Color) -> some View {
        VStack(spacing: 8) {
            HStack { Image(systemName: symbol).foregroundStyle(c).frame(width: 28); Text(name); Spacer(); Text(n, format: .number).font(.display(18, relativeTo: .title2)) }
            GeometryReader { g in Capsule().fill(Color(.soft)).overlay(alignment: .leading) { Capsule().fill(c).frame(width: g.size.width * Double(n) / Double(max(1, of))) } }.frame(height: 6)
        }
        .accessibilityElement(children: .ignore).accessibilityLabel("\(name), \(n) of \(of)")
    }
    private var platforms: some View {
        let all = Platform.allCases.map { p in (p, store.accounts.count { $0.f == 1 && $0.p == p.rawValue }) }, top = max(1, all.map(\.1).max() ?? 1)
        return HStack(alignment: .bottom) {
            ForEach(all, id: \.0) { p, n in
                VStack(spacing: 8) {
                    RoundedRectangle(cornerRadius: 18, style: .continuous).fill(n == top ? Color(.signal) : Color(.lilac)).frame(width: 52, height: max(20, 130 * Double(n) / Double(top)))
                    Image(p.logo).resizable().frame(width: 26, height: 26); Text(n, format: .number).font(.subheadline.weight(.semibold))
                }
                .frame(maxWidth: .infinity).accessibilityElement(children: .ignore).accessibilityLabel("\(p.name), \(n) accounts")
            }
        }
    }
}
