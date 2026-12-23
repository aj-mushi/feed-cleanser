import PhotosUI
import SwiftUI
import UniformTypeIdentifiers

struct ImportView: View {
    var finished: () -> Void
    @Environment(FeedStore.self) private var store
    @State private var platform = Platform.ig
    @State private var choosing = false
    @State private var photos: [PhotosPickerItem] = []
    @State private var found: ListReader.Found?
    @State private var names: [Name] = []
    @State private var fromShots = false
    @State private var whole = true
    @State private var busy = false
    @State private var problem: String?
    struct Name: Identifiable { let id = UUID(); var text: String }

    var body: some View {
        NavigationStack {
            Form {
                Section { platforms.listRowInsets(.init()).listRowBackground(Color.clear) }
                Section {
                    HStack(spacing: 12) {
                        Button { choosing = true } label: { tile("File", "doc.zipper") }.buttonStyle(.plain).disabled(platform == .x)  .opacity(platform == .x ? 0.45 : 1)
                        PhotosPicker(selection: $photos, maxSelectionCount: 40, matching: .images) { tile("Screenshots", "photo.on.rectangle") }.buttonStyle(.plain)
                    }
                    .listRowInsets(.init()).listRowBackground(Color.clear)
                } footer: { Text("Read on this iPhone. Your file and pictures are not uploaded.") }
                if busy { Section { HStack(spacing: 12) { ProgressView(); Text("Reading") } }.listRowBackground(Color(.card)) }
                if let problem { Section { Label(problem, systemImage: "exclamationmark.triangle") }.listRowBackground(Color(.card)) }
                if fromShots { checking }
                if let result { review(result) } else { Section("How to get your list") { ForEach(Array(platform.steps.enumerated()), id: \.offset) { i, s in Label { Text(s) } icon: { Image(systemName: "\(i + 1).circle") } } }.listRowBackground(Color(.card)) }
            }
            .scrollContentBackground(.hidden).background(Color(.mist).ignoresSafeArea()).navigationTitle("Import").toolbarTitleDisplayMode(.inlineLarge)
        }
        .fileImporter(isPresented: $choosing, allowedContentTypes: [.zip, .json, .html, .commaSeparatedText, .plainText], allowsMultipleSelection: true) { r in
            switch r { case .success(let urls): Task { await read(urls) }; case .failure: problem = "That file could not be opened." }
        }
        .onChange(of: photos) { _, p in if !p.isEmpty { Task { await look(p) } } }
        .onChange(of: platform) { clear() }
        #if DEBUG
        .task { if ProcessInfo.processInfo.arguments.contains("-sampleImport") { found = .init(fol: store.accounts.filter { $0.p == "ig" }.dropFirst(3).map { .init(h: $0.h, n: "") } + [.init(h: "brand.new.one", n: ""), .init(h: "brand.new.two", n: "")], hasFol: true) } }
        #endif
    }

    private var platforms: some View {
        HStack(alignment: .top) {
            ForEach(Platform.allCases) { p in
                Button { withAnimation(.snappy) { platform = p } } label: {
                    VStack(spacing: 7) {
                        Image(p.logo).resizable().frame(width: 31, height: 31).frame(width: 66, height: 66).foregroundStyle(p == platform ? .white : Color(.ink)).background(p == platform ? Color(.signal) : Color(.card), in: .circle)
                        Text(p.name).font(.footnote).fontWeight(.medium).lineLimit(1).minimumScaleFactor(0.8)
                    }.frame(maxWidth: .infinity)
                }
                .buttonStyle(.plain).accessibilityLabel(p.name).accessibilityAddTraits(p == platform ? .isSelected : [])
            }
        }
        .foregroundStyle(Color(.ink)).dynamicTypeSize(...DynamicTypeSize.xxLarge)
    }
    private func tile(_ name: String, _ symbol: String) -> some View {
        VStack(spacing: 10) { Image(systemName: symbol).font(.system(size: 30)).foregroundStyle(.tint).frame(height: 36); Text(name).font(.subheadline.weight(.semibold)).foregroundStyle(Color(.ink)).lineLimit(1).minimumScaleFactor(0.6) }
            .padding(.horizontal, 10).frame(maxWidth: .infinity).padding(.vertical, 24).background(Color(.card), in: .rect(cornerRadius: 28, style: .continuous)).contentShape(.rect)
    }

    // MARK: Checking before anything changes

    private var result: ListReader.Found? {
        if fromShots { let rows = names.compactMap { ListReader.handle($0.text, platform) }.map { ListReader.Row(h: $0, n: "") }; return rows.isEmpty ? nil : ListReader.merge([.init(fol: rows, hasFol: true)]) }
        return found
    }
    private var checking: some View {
        Section {
            ForEach($names) { $n in
                HStack { TextField("Username", text: $n.text).textInputAutocapitalization(.never).autocorrectionDisabled(); if ListReader.handle(n.text, platform) == nil { Image(systemName: "exclamationmark.circle").foregroundStyle(Color(.warn)).accessibilityLabel("Not a valid username") } }
            }
            .onDelete { names.remove(atOffsets: $0) }
        } header: { Text("Check the usernames") } footer: { Text("Text reading makes mistakes. Tap one to fix it, or swipe to remove it.") }.listRowBackground(Color(.card))
    }
    @ViewBuilder private func review(_ r: ListReader.Found) -> some View {
        let complete = whole && !fromShots, c = store.plan(r, platform, complete: complete)
        Section {
            if r.hasFol { line("New", "plus.circle.fill", c.added, Color(.good)); line("Already here", "equal.circle.fill", c.same, Color(.quiet)) }
            if c.left > 0 { line("No longer in the list", "minus.circle.fill", c.left, Color(.warn)) }
            if c.confirmed > 0 { line("Unfollows confirmed", "checkmark.circle.fill", c.confirmed, Color(.good)) }
            if c.reopened > 0 { line("Still followed", "arrow.uturn.backward.circle.fill", c.reopened, Color(.warn)) }
            if r.hasFans { line("Followers", "person.2.circle.fill", r.fans.count, .accentColor) }
            if r.skipped > 0 { line("Rows skipped", "questionmark.circle.fill", r.skipped, Color(.quiet)) }
            if !fromShots && r.hasFol { Toggle("This is my whole list", isOn: $whole) }
        } header: { Text("What will change") }.listRowBackground(Color(.card))
        Section {
            Button { Task { busy = true; let p = platform, trouble = await store.save(r, p, complete: complete); busy = false; if let trouble { problem = trouble } else { clear(); finished() } } } label: { Text("Import").font(.subheadline.weight(.semibold)).frame(maxWidth: .infinity).padding(.vertical, 6) }
                .buttonStyle(.glassProminent).tint(Color(.signal)).foregroundStyle(.white).disabled(busy).listRowBackground(Color.clear).listRowInsets(.init())
        } footer: { Text(store.phase == .sample ? "This replaces the sample accounts. Sign in first if you want it saved." : store.isLive ? "A restore point is saved first." : "This list is on this iPhone only.") }
    }
    private func line(_ name: String, _ symbol: String, _ n: Int, _ c: Color) -> some View {
        HStack { Image(systemName: symbol).foregroundStyle(c); Text(name); Spacer(); Text(n, format: .number).font(.display(17, relativeTo: .title3)) }.accessibilityElement(children: .combine)
    }

    private func clear() { found = nil; names = []; fromShots = false; problem = nil; photos = []; whole = true }
    private func read(_ urls: [URL]) async {
        clear(); busy = true; defer { busy = false }; let p = platform
        do {
            let parts = try await Task.detached { try urls.flatMap { url -> [ListReader.Found] in
                let open = url.startAccessingSecurityScopedResource(); defer { if open { url.stopAccessingSecurityScopedResource() } }
                let data = try Data(contentsOf: url, options: .mappedIfSafe)
                return url.pathExtension.lowercased() == "zip" ? try ListReader.zip(data, p) : [try ListReader.read(name: url.lastPathComponent, text: String(decoding: data, as: UTF8.self), p)]
            } }.value
            let r = ListReader.merge(parts); if r.fol.isEmpty && r.fans.isEmpty { problem = "There are no usernames in that file." } else { found = r }
        } catch { problem = (error as? ReadError)?.errorDescription ?? "That file could not be opened." }
    }
    private func look(_ items: [PhotosPickerItem]) async {
        clear(); busy = true; defer { busy = false }; let p = platform; var all: [String] = []
        do { for i in items { if let d = try await i.loadTransferable(type: Data.self) { all += try await ShotReader.handles(in: d, p) } } } catch { problem = (error as? ReadError)?.errorDescription ?? "One of those pictures could not be opened." }
        var seen = Set<String>(); names = all.filter { seen.insert($0.lowercased()).inserted }.map { Name(text: $0) }
        fromShots = !names.isEmpty; if names.isEmpty && problem == nil { problem = "No usernames found. Take the screenshots on your Following list." }
    }
}

extension Platform {
    var steps: [String] {
        switch self {
        case .ig: ["In Instagram, open Accounts Center, then Your information and permissions.", "Export your information to your device: Followers and following only, All time, JSON.", "When it is ready, save the ZIP to Files, then tap File above."]
        case .tt: ["In TikTok, open Settings and privacy, then Account, then Download your data.", "Choose JSON and request it.", "When it is ready, save the ZIP to Files, then tap File above."]
        case .x: ["Open your X profile and tap Following.", "Take screenshots as you scroll.", "Tap Screenshots above and pick them all."]
        case .th: ["Open your Threads profile, tap your followers, then Following.", "Take screenshots as you scroll.", "Tap Screenshots above and pick them all."]
        }
    }
}
