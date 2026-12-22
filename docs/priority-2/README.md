# Feed Cleanser 10, priority 2: results

22 December 2026. Base commit `e423fe0` on `main`. Branch `feed-cleanser-10-p2`. Not merged and not deployed.

**Every result in the tables is simulated**: Chromium at phone size (390×844 unless stated), a stand-in for Supabase, and invented accounts. Safari's engine could not be installed here, so nothing below was run in Safari. Checks that need a real iPhone or the live site are listed as blocked.

## What changed

| Task | Before | Now |
|---|---|---|
| FC-08 | Home held the score, charts and platforms, and the next step was lower down | Home leads with review progress and one next action. Charts are on Insights. Profile is at the top right, with Topics one tap away |
| FC-09 | Totals only | Account Centre: username, picture or initials, latest totals with date and source, and two ways to update them. Separate from the Feed Cleanser login |
| FC-10 | One endless list | Quick Clean (up to ten), Focus (five minutes, pauses when you leave), and select several with a confirmation |
| FC-11 | Offline opening needed the network for your data | Your list opens offline, edits wait on the device, and edits from two devices are joined. Contrast, labels, tap sizes and safe areas checked |

## Browser journeys: 80 of 80 pass

Run with `npm install --no-save axe-core && python3 tests/browser/priority2.py <previous web folder>`. The priority 1 journeys also pass, 70 of 70, after pointing them at the new places on screen. `node --test`: 37 of 37.

| Task | Check | Expected | Actual | Result |
|---|---|---|---|---|
| FC-08 | Next action, sample, 375×812, light | 11 off-topic accounts to review, yes | 11 off-topic accounts to review, yes | Pass |
| FC-08 | Next action, sample, 375×812, dark | 11 off-topic accounts to review, yes | 11 off-topic accounts to review, yes | Pass |
| FC-08 | Next action, sample, 390×844, light | 11 off-topic accounts to review, yes | 11 off-topic accounts to review, yes | Pass |
| FC-08 | Next action, sample, 390×844, dark | 11 off-topic accounts to review, yes | 11 off-topic accounts to review, yes | Pass |
| FC-08 | Next action, empty, 375×812, light | Bring in your following list, yes | Bring in your following list, yes | Pass |
| FC-08 | Next action, empty, 375×812, dark | Bring in your following list, yes | Bring in your following list, yes | Pass |
| FC-08 | Next action, empty, 390×844, light | Bring in your following list, yes | Bring in your following list, yes | Pass |
| FC-08 | Next action, empty, 390×844, dark | Bring in your following list, yes | Bring in your following list, yes | Pass |
| FC-08 | Next action, returning, 375×812, light | 23 off-topic accounts to review, yes | 23 off-topic accounts to review, yes | Pass |
| FC-08 | Next action, returning, 375×812, dark | 23 off-topic accounts to review, yes | 23 off-topic accounts to review, yes | Pass |
| FC-08 | Next action, returning, 390×844, light | 23 off-topic accounts to review, yes | 23 off-topic accounts to review, yes | Pass |
| FC-08 | Next action, returning, 390×844, dark | 23 off-topic accounts to review, yes | 23 off-topic accounts to review, yes | Pass |
| FC-08 | Next action, queue left, 375×812, light | 1 account in your queue, yes | 1 account in your queue, yes | Pass |
| FC-08 | Next action, queue left, 375×812, dark | 1 account in your queue, yes | 1 account in your queue, yes | Pass |
| FC-08 | Next action, queue left, 390×844, light | 1 account in your queue, yes | 1 account in your queue, yes | Pass |
| FC-08 | Next action, queue left, 390×844, dark | 1 account in your queue, yes | 1 account in your queue, yes | Pass |
| FC-08 | Next action, unread, 375×812, light | 9 accounts to read, yes | 9 accounts to read, yes | Pass |
| FC-08 | Next action, unread, 375×812, dark | 9 accounts to read, yes | 9 accounts to read, yes | Pass |
| FC-08 | Next action, unread, 390×844, light | 9 accounts to read, yes | 9 accounts to read, yes | Pass |
| FC-08 | Next action, unread, 390×844, dark | 9 accounts to read, yes | 9 accounts to read, yes | Pass |
| FC-08 | Next action, finished, 375×812, light | All reviewed, yes | All reviewed, yes | Pass |
| FC-08 | Finished means the progress line agrees | 1 of 1 reviewed | 1 of 1 reviewed | Pass |
| FC-08 | Next action, finished, 375×812, dark | All reviewed, yes | All reviewed, yes | Pass |
| FC-08 | Finished means the progress line agrees | 1 of 1 reviewed | 1 of 1 reviewed | Pass |
| FC-08 | Next action, finished, 390×844, light | All reviewed, yes | All reviewed, yes | Pass |
| FC-08 | Finished means the progress line agrees | 1 of 1 reviewed | 1 of 1 reviewed | Pass |
| FC-08 | Next action, finished, 390×844, dark | All reviewed, yes | All reviewed, yes | Pass |
| FC-08 | Finished means the progress line agrees | 1 of 1 reviewed | 1 of 1 reviewed | Pass |
| FC-08 | Platform and pending count survive every page | X, 3 | X, 3 | Pass |
| FC-08 | And a reload | 3, X | 3, X | Pass |
| FC-08 | Every former page still opens at its old address | yes, yes, yes, yes, yes, yes, yes, yes | yes, yes, yes, yes, yes, yes, yes, yes | Pass |
| FC-08 | Topics is one tap from Profile | yes | yes | Pass |
| FC-08 | Charts, groups and score are on Insights | yes, yes, yes, yes, yes | yes, yes, yes, yes, yes | Pass |
| FC-09 | Instagram offers two ways to update | Type them, Use a screenshot | Type them, Use a screenshot | Pass |
| FC-09 | No Connect or Reconnect control | 0 | 0 | Pass |
| FC-09 | App login is separate from social profiles | yes | yes | Pass |
| FC-09 | An impossible username is refused | That is not a valid username. | That is not a valid username. | Pass |
| FC-09 | Initials stand in for a picture | FI, @First.Me | FI, @First.Me | Pass |
| FC-09 | A picture replaces the initials | yes | yes | Pass |
| FC-09 | A screenshot updates the totals and says so | yes | yes | Pass |
| FC-09 | A new username asks if it is the same account | yes | yes | Pass |
| FC-09 | A different profile starts blank | SE, Not set Followers Not set Following | SE, Not set Followers Not set Following | Pass |
| FC-09 | Switching back brings its own totals, dates and picture | (picture data) 1,250 Followers Screenshot, Dec 22, 2026 390 Following Screenshot, Dec 22, 2026, data:image/jpeg;base64,/9j/4AAQSkZJRgAB… | (picture data) 1,250 Followers Screenshot, Dec 22, 2026 390 Following Screenshot, Dec 22, 2026, data:image/jpeg;base64,/9j/4AAQSkZJRgAB… | Pass |
| FC-09 | History stays separate | yes, no | yes, no | Pass |
| FC-09 | And the second profile kept its own | 77 Followers Typed by you, Dec 22, 2026 9 Following Typed by you, Dec 22, 2026 | 77 Followers Typed by you, Dec 22, 2026 9 Following Typed by you, Dec 22, 2026 | Pass |
| FC-09 | Profiles survive a reload | 77 Followers Typed by you, Dec 22, 2026 9 Following Typed by you, Dec 22, 2026, @second_me, yes | 77 Followers Typed by you, Dec 22, 2026 9 Following Typed by you, Dec 22, 2026, @second_me, yes | Pass |
| FC-10 | Seven accounts end after seven, protected and personal left out | 7, yes, no, 7 accounts reviewed. | 7, yes, no, 7 accounts reviewed. | Pass |
| FC-10 | Undo steps back to the last account | ig:gossip_6, Quick Clean 7 of 7 | ig:gossip_6, Quick Clean 7 of 7 | Pass |
| FC-10 | Quick Clean stops at ten | Quick Clean 1 of 10 | Quick Clean 1 of 10 | Pass |
| FC-10 | Swipes: left queues, right keeps, up protects, down skips | Quick Clean 5 of 10, Queue (1), Kept (2) | Quick Clean 5 of 10, Queue (1), Kept (2) | Pass |
| FC-10 | Closing and carrying on keeps the place | Quick Clean 5 of 10 | Quick Clean 5 of 10 | Pass |
| FC-10 | The same four with the keyboard | Quick Clean 9 of 10, Queue (2), Kept (4) | Quick Clean 9 of 10, Queue (2), Kept (4) | Pass |
| FC-10 | Leave Focus at 2:00, return after a minute: still two minutes | 2:00, yes, ig:gossip_2, 3 of 12 | 2:00, yes, ig:gossip_2, 3 of 12 | Pass |
| FC-10 | Going to another page also stops the clock | yes | yes | Pass |
| FC-10 | A locked phone does not use up the time | yes | yes | Pass |
| FC-10 | After a reload Home offers to carry on | yes | yes | Pass |
| FC-10 | Reload restores the account, position and time (within 6 s) | ig:gossip_2, 3 of 12, yes | ig:gossip_2, 3 of 12, yes | Pass |
| FC-10 | Focus ends after five minutes | Time’s up | Time’s up | Pass |
| FC-10 | Select all, then Queue: asks first, and leaves out the unclear ones | 5 selected, yes, yes | 5 selected, yes, yes | Pass |
| FC-10 | Cancel changes nothing | Queue (0) | Queue (0) | Pass |
| FC-10 | Confirming queues only this platform, never the protected one | ig:gossip_0, ig:gossip_1, ig:gossip_2 | ig:gossip_0, ig:gossip_1, ig:gossip_2 | Pass |
| FC-10 | One Undo takes them all back | Queue (0) | Queue (0) | Pass |
| FC-11 | axe: contrast, labels and roles, light, 14 screens | none | none | Pass |
| FC-11 | Tap targets are at least 44 px, light | none | none | Pass |
| FC-11 | No repeated ids, light | none | none | Pass |
| FC-11 | axe: contrast, labels and roles, dark, 14 screens | none | none | Pass |
| FC-11 | Tap targets are at least 44 px, dark | none | none | Pass |
| FC-11 | No repeated ids, dark | none | none | Pass |
| FC-11 | With a short screen, as when a keyboard is open, the focused box stays visible (emulated) | yes, yes, yes, yes, yes | yes, yes, yes, yes, yes | Pass |
| FC-11 | Edit topics, switch screens: long tags wrap, nothing scrolls sideways | yes, 0 | yes, 0 | Pass |
| FC-11 | All four card actions sit above the dock at 375×812 | yes | yes | Pass |
| FC-11 | Keyboard focus is visible | solid3px | solid3px | Pass |
| FC-11 | Reduced motion: nothing animates | 0 | 0 | Pass |
| FC-11 | Reopens offline with your own list, even when the login needs renewing | Good, 2 off-topic accounts to review | Good, 2 off-topic accounts to review | Pass |
| FC-11 | Offline edits say they are kept on this device | yes | yes | Pass |
| FC-11 | They survive closing and reopening offline | Queue (1) | Queue (1) | Pass |
| FC-11 | Back online: the offline edit and the other device’s edit are both saved | queue, Changed elsewhere, Changed elsewhere | queue, Changed elsewhere, Changed elsewhere | Pass |
| FC-11 | Signing out removes the copy on this device | 0, none | 0, none | Pass |
| Rollback | The live version opens this data and keeps profiles when it saves | second_me, ig:first.me | second_me, ig:first.me | Pass |
| All | No page errors | none | none | Pass |

## Real device and live checks

| Task | Check | Result |
|---|---|---|
| FC-01 to FC-07 | Own data, real Instagram export, iPhone Safari and Home Screen on the published priority 1 version | Confirmed by the owner, 22 December 2026 |
| FC-11 | iPhone Safari and Home Screen app: keyboard open, edit topics, switch screens, no clipping | **Blocked**: needs a real iPhone and the published version |
| FC-11 | iPhone Home Screen app: all four swipes, open in flight mode, edit, reconnect | **Blocked**: same reason |
| FC-10 | Focus with the phone really locked for a minute | **Blocked**: same reason. A simulated clock passes |
| FC-09 | Totals read from a real profile screenshot in Account Centre | **Blocked**: same reason. An invented one passes |

## Problems found and fixed while testing

- Two parts of the page shared the name `next`, so “Next” in the queue wrote into the wrong box.
- An empty chart was left at the bottom of Insights, repeating the names of the real one.
- Offline, the “kept on this device” message was overwritten straight away.
- The finished screen said “1 of 2 reviewed” beside “All reviewed”. Progress now counts only accounts that need a decision.
- Some buttons were under 44 px, and the count badge on desktop sat under its label.

## Known limits

- One profile per platform is shown at a time. Earlier ones are kept and can be switched back to. The list of accounts you follow is shared between them.
- Select all leaves mixed and name-only accounts out of Queue. Ticking one yourself includes it.
- If two devices change the same field while one is offline, the device that was offline wins.
- The device copy of your list is removed when you sign out. It is not encrypted beyond the phone's own protection.

## Database

No change. New data sits in the existing `me` document: `profiles`, `past` and `run`.

## Rollback

Revert the merge commit, then run **Publish app**. The previous version was opened on data saved by this one and kept it intact when it saved.

## Screens (invented accounts)

![Home before and after](home-before-after.jpg)
![Home in four states](home-states.jpg)
![Quick Clean, Focus and select several](clean.jpg)
![Insights and Profile](insights-profile.jpg)
