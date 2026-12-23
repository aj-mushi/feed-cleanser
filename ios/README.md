# Feed Cleanser for iPhone

SwiftUI, iOS 26.1 or later, built with Xcode 27. It opens with sample accounts. Signing in with Google opens your own list, the same one the web app uses. Each change is saved as the fields that differ, and only if nobody else changed that block in between. An import saves a restore point first.

Sign-in needs `feedcleanser://auth` in Supabase, under Authentication, URL Configuration, Redirect URLs.

| Part | What it does |
|---|---|
| `App/Model/Account.swift` | The web app's scoring rules, in Swift. Tests compare the two on every case |
| `App/Model/BubbleEngine.swift` | Moves the bubbles |
| `App/Model/Backend.swift` | Sign-in and reading the saved list. No code here writes to it, and a test checks that |
| `App/Model/ListReader.swift`, `ShotReader.swift` | Read exports and screenshots on the iPhone |
| `App/Views/` | Home, the Clean session, the Clean list and Insights |
| `Tools/fixtures.mjs` | Writes the sample and the expected answers from `web/core.js` |

Push to the `iphone-app` branch and GitHub builds it on an Apple machine, runs the tests, and puts the screenshots and a recording on the `iphone-app-results` branch. On a Mac: `brew install xcodegen && xcodegen generate && open FeedCleanser.xcodeproj`.

Fonts: SF Pro (the system font) for text, Inter Display Bold for large numbers and names (`Resources/Fonts/Inter-OFL.txt`). Platform logos: Phosphor Icons (`Resources/Phosphor-LICENSE.txt`).
