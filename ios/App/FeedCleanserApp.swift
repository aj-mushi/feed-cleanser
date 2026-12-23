import SwiftUI

@main
struct FeedCleanserApp: App {
    @State private var store = FeedStore()
    @AppStorage("look") private var look = "auto"
    var body: some Scene {
        WindowGroup {
            RootView().environment(store)
                .task {
                    #if DEBUG
                    if ProcessInfo.processInfo.arguments.contains("-bigSample") { store.showBigSample(); return }
                    #endif
                    await store.open()
                }
            .tint(.accentColor)
                .preferredColorScheme(look == "dark" ? .dark : look == "light" ? .light : nil)
        }
    }
}

/// A batch of accounts to go through.
struct Session: Identifiable { let id = UUID(); var ids: [String] }

struct RootView: View {
    @Environment(FeedStore.self) private var store
    @State private var session: Session?
    var body: some View {
        // Functional layer: the system tab bar is Liquid Glass already.
        TabView {
            Tab("Home", systemImage: "house") { HomeView(session: $session) }
            Tab("Clean", systemImage: "rectangle.stack") { CleanListView(session: $session) }.badge(store.offTopic.count)
            Tab("Insights", systemImage: "chart.bar") { InsightsView() }
        }
        .fullScreenCover(item: $session) { CleanSessionView(ids: $0.ids) }
    }
}

extension Font {
    /// Inter for large numbers and names. Everything else is SF Pro, the system font.
    static func display(_ size: CGFloat, relativeTo style: Font.TextStyle = .largeTitle) -> Font { .custom("InterDisplay-Bold", size: size, relativeTo: style) }
}

extension Text {
    /// Tightens the space between letters, but not after the last one: iOS would cut that letter's edge off.
    init(tight s: String, _ by: CGFloat) {
        var a = AttributedString(s)
        if let last = a.characters.indices.last { a[a.startIndex..<last].kern = by }
        self.init(a)
    }
}

/// A round Liquid Glass button for the top corners.
struct RoundGlassButton: View {
    var label: String, symbol: String, action: () -> Void
    var body: some View {
        Button(action: action) { Image(systemName: symbol).font(.system(size: 19, weight: .semibold)).frame(width: 34, height: 34).contentTransition(.symbolEffect(.replace)) }
            .buttonStyle(.glass(.clear)).buttonBorderShape(.circle).foregroundStyle(Color(.ink)).accessibilityLabel(label)
    }
}
