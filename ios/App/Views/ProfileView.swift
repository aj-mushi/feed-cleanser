import AuthenticationServices
import SwiftUI

/// A system sheet, which is Liquid Glass already.
struct ProfileView: View {
    @Environment(FeedStore.self) private var store
    @Environment(\.dismiss) private var dismiss
    @Environment(\.webAuthenticationSession) private var browser
    @AppStorage("look") private var look = "auto"
    @State private var problem: String?
    @State private var busy = false

    var body: some View {
        NavigationStack {
            List {
                Section {
                    if store.backend.login == nil && !store.isLive {
                        VStack(alignment: .leading, spacing: 6) {
                            Text("Open your own list").font(.subheadline.weight(.semibold))
                            Text("Use the same Google account as the web app.").font(.footnote).foregroundStyle(Color(.quiet))
                        }
                        Button { Task { await signIn() } } label: { Label("Continue with Google", systemImage: "person.crop.circle.badge.checkmark").fontWeight(.semibold) }.disabled(busy)
                    } else {
                        LabeledContent { if store.phase == .loading { ProgressView() } } label: {
                            Label { VStack(alignment: .leading) { Text(store.firstName.isEmpty ? "Signed in" : store.firstName).font(.subheadline.weight(.semibold)); Text(store.email).font(.footnote).foregroundStyle(Color(.quiet)) } } icon: { Image(systemName: "person.crop.circle.fill").font(.title) }
                        }
                        Button("Refresh", systemImage: "arrow.clockwise") { Task { await store.open() } }.disabled(store.phase == .loading)
                        Button("Sign out", systemImage: "rectangle.portrait.and.arrow.right", role: .destructive) { Task { await store.signOut() } }
                    }
                    if let text = problem ?? failure { Label(text, systemImage: "exclamationmark.triangle").font(.footnote) }
                } footer: {
                    Text(store.isLive ? (store.saving == .saved ? "\(store.accounts.count.formatted()) accounts, saved to your account." : store.saving == .busy ? "Saving" : "Offline. Your changes are kept on this iPhone and saved later.") : store.phase == .imported ? "Your imported list is on this iPhone only, until you close the app. Sign in to save lists." : "You are looking at invented sample accounts. They are never saved.")
                }
                Section { Picker("Appearance", selection: $look) { Text("Automatic").tag("auto"); Text("Light").tag("light"); Text("Dark").tag("dark") } }
            }
            .navigationTitle("Profile").navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Close", systemImage: "xmark") { dismiss() } } }
        }
        .presentationDetents([.medium, .large])
    }
    private var failure: String? { if case .failed(let t) = store.phase { t } else { nil } }

    private func signIn() async {
        busy = true; problem = nil; defer { busy = false }
        let proof = Backend.Proof()
        do {
            let reply = try await browser.authenticate(using: Backend.signInPage(proof), callback: .customScheme(Backend.scheme), additionalHeaderFields: [:])
            try await store.backend.finish(reply, proof); await store.open(); if store.isLive { dismiss() }
        } catch let e as ASWebAuthenticationSessionError where e.code == .canceledLogin { return }
        catch BackendError.notAllowed(let why) { problem = why }
        catch { problem = "The sign-in did not finish. Try again." }
    }
}
