import XCTest

final class Journey: XCTestCase {
    override func setUp() { continueAfterFailure = false }
    private func start(_ args: [String] = []) -> XCUIApplication { let app = XCUIApplication(); app.launchArguments = ["-look", "light"] + args; app.launch(); return app }
    private func shot(_ name: String) { let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot()); a.name = name; a.lifetime = .keepAlways; add(a) }
    private func bubble(_ app: XCUIApplication, _ id: String) -> XCUIElement { app.descendants(matching: .any)["bubble-" + id].firstMatch }

    func test1Home() {
        let app = start(); XCTAssertTrue(bubble(app, "clean").waitForExistence(timeout: 20)); sleep(2); shot("1-home")
        bubble(app, "Gossip").tap(); XCTAssertTrue(app.buttons["All topics"].waitForExistence(timeout: 5)); sleep(1); shot("2-topic")
        app.buttons["All topics"].tap(); app.buttons["TikTok"].tap(); sleep(1); shot("3-tiktok"); app.buttons["All platforms"].tap()
        let b = bubble(app, "Football"); XCTAssertTrue(b.waitForExistence(timeout: 5))
        b.press(forDuration: 0.05, thenDragTo: bubble(app, "clean"), withVelocity: .slow, thenHoldForDuration: 0.5); sleep(1); shot("4-after-drag")
        XCTAssertFalse(app.buttons["All topics"].exists, "a drag is not a tap")
    }
    func test2Clean() {
        let app = start(); let clean = bubble(app, "clean"); XCTAssertTrue(clean.waitForExistence(timeout: 20)); sleep(1); clean.tap()
        let q = app.buttons["action-Queue"]; XCTAssertTrue(q.waitForExistence(timeout: 5)); sleep(1); shot("5-clean")
        func done(_ n: Int) { XCTAssertTrue(app.descendants(matching: .any).matching(NSPredicate(format: "label == %@", "\(n) of 10 reviewed")).firstMatch.waitForExistence(timeout: 5), "\(n) reviewed") }
        q.tap(); done(1); app.buttons["action-Keep"].tap(); done(2); app.buttons["action-Protect"].tap(); done(3); app.buttons["action-Skip"].tap(); done(4)
        app.buttons["Undo"].tap(); done(3); app.buttons["Undo"].tap(); done(2)
        let mid = app.coordinate(withNormalizedOffset: .init(dx: 0.5, dy: 0.45))
        mid.press(forDuration: 0.02, thenDragTo: app.coordinate(withNormalizedOffset: .init(dx: 0.02, dy: 0.45)), withVelocity: .fast, thenHoldForDuration: 0); done(3)
        mid.press(forDuration: 0.02, thenDragTo: app.coordinate(withNormalizedOffset: .init(dx: 0.98, dy: 0.45)), withVelocity: .fast, thenHoldForDuration: 0); done(4)
        app.buttons["action-Topic"].tap(); XCTAssertTrue(app.staticTexts["Up to three topics"].waitForExistence(timeout: 5)); sleep(1); shot("6-topics"); app.buttons["Cancel"].tap(); sleep(1)
        for n in 5...10 { app.buttons["action-Queue"].tap(); if n < 10 { done(n) } }
        XCTAssertTrue(app.staticTexts["Done"].waitForExistence(timeout: 5)); sleep(1); shot("7-done"); app.buttons["Finish"].tap(); sleep(3); shot("8-home-after")
        app.tabBars.buttons["Clean"].tap(); XCTAssertTrue(app.buttons["Queue 8"].waitForExistence(timeout: 5)); app.buttons["Queue 8"].tap(); sleep(1); shot("9-queue")
        app.tabBars.buttons["Insights"].tap(); sleep(1); shot("10-insights")
    }
    func test6ProfileAndABigList() {
        let app = start(); XCTAssertTrue(app.buttons["Profile"].waitForExistence(timeout: 20)); app.buttons["Profile"].tap()
        XCTAssertTrue(app.buttons["Continue with Google"].waitForExistence(timeout: 5)); sleep(1); shot("15-profile"); app.terminate()
        let big = start(["-bigSample"]); XCTAssertTrue(bubble(big, "People").waitForExistence(timeout: 20)); sleep(2); shot("16-big-home")
        bubble(big, "Gossip").tap(); sleep(2); shot("17-big-topic"); bubble(big, "clean").tap(); XCTAssertTrue(big.buttons["action-Queue"].waitForExistence(timeout: 5)); sleep(1); shot("18-big-clean")
    }
    func test7DiscoverAndImport() {
        let app = start(["-sampleImport"]); XCTAssertTrue(bubble(app, "clean").waitForExistence(timeout: 20)); app.tabBars.buttons["Discover"].tap()
        XCTAssertTrue(app.buttons["Not for me"].firstMatch.waitForExistence(timeout: 5)); sleep(1); shot("19-discover")
        let n = app.buttons.matching(identifier: "Not for me").count; app.buttons["Not for me"].firstMatch.tap(); sleep(1); XCTAssertEqual(app.buttons.matching(identifier: "Not for me").count, n - 1)
        app.tabBars.buttons["Import"].tap(); XCTAssertTrue(app.staticTexts["What will change"].waitForExistence(timeout: 5) || app.staticTexts["WHAT WILL CHANGE"].exists); sleep(1); shot("20-import-review")
        app.buttons["TikTok"].tap(); sleep(1); shot("21-import"); app.buttons["X"].tap(); sleep(1); XCTAssertFalse(app.buttons["File"].isEnabled)
    }
    func test8NewScreensInDarkAndLargeText() {
        for (name, args) in [("22-dark", ["-look", "dark"]), ("24-large", ["-UIPreferredContentSizeCategoryName", "UICTContentSizeCategoryAccessibilityL"])] {
            let app = start(["-sampleImport"] + args); XCTAssertTrue(app.tabBars.buttons["Discover"].waitForExistence(timeout: 20)); app.tabBars.buttons["Discover"].tap(); sleep(2); shot(name + "-discover")
            app.tabBars.buttons["Import"].tap(); sleep(2); shot(name + "-import"); app.terminate()
        }
    }
    func test3Dark() {
        let app = start(["-look", "dark"]); let clean = bubble(app, "clean"); XCTAssertTrue(clean.waitForExistence(timeout: 20)); sleep(2); shot("11-home-dark"); clean.tap()
        XCTAssertTrue(app.buttons["action-Queue"].waitForExistence(timeout: 5)); sleep(1); shot("12-clean-dark")
    }
    func test4Accessibility() throws {
        let app = start(); XCTAssertTrue(bubble(app, "clean").waitForExistence(timeout: 20)); sleep(2)
        var found: [String] = []
        try app.performAccessibilityAudit(for: [.contrast, .hitRegion, .sufficientElementDescription, .trait]) { i in found.append("home: \(i.compactDescription) \(i.element?.label ?? "")"); return true }
        bubble(app, "clean").tap(); sleep(2)
        try app.performAccessibilityAudit(for: [.contrast, .hitRegion, .sufficientElementDescription, .trait]) { i in found.append("clean: \(i.compactDescription) \(i.element?.label ?? "")"); return true }
        let a = XCTAttachment(string: found.joined(separator: "\n")); a.name = "accessibility"; a.lifetime = .keepAlways; add(a); print("AUDIT", found)
    }
    func test5LargeText() {
        let app = start(["-UIPreferredContentSizeCategoryName", "UICTContentSizeCategoryAccessibilityXXL"]); let clean = bubble(app, "clean"); XCTAssertTrue(clean.waitForExistence(timeout: 20)); sleep(2); shot("13-home-large-text"); clean.tap(); sleep(2); shot("14-clean-large-text")
    }
}
