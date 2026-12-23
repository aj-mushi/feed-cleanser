# Feed Cleanser for iPhone

SwiftUI, iOS 26.1 or later, built with Xcode 27. **Sample accounts only for now**: no sign-in, nothing is saved or sent.

| Part | What it does |
|---|---|
| `App/Model/Account.swift` | The web app's scoring rules, in Swift. Tests compare the two on every case |
| `App/Model/BubbleEngine.swift` | Moves the bubbles |
| `App/Views/` | Home, the Clean session, the Clean list and Insights |
| `Tools/fixtures.mjs` | Writes the sample and the expected answers from `web/core.js` |

Push to the `iphone-app` branch and GitHub builds it on an Apple machine, runs the tests, and puts the screenshots and a recording on the `iphone-app-results` branch. On a Mac: `brew install xcodegen && xcodegen generate && open FeedCleanser.xcodeproj`.

Fonts: SF Pro (the system font) for text, Inter Display Bold for large numbers and names (`Resources/Fonts/Inter-OFL.txt`). Platform logos: Phosphor Icons (`Resources/Phosphor-LICENSE.txt`).
