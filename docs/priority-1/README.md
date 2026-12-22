# Feed Cleanser 10, priority 1: results

22 December 2026. Base commit `2a73d5a` on `main`. Branch `feed-cleanser-10-p1`. Not merged and not deployed.

**Every result below is simulated**: Chromium at iPhone size (390×844 unless stated), a stand-in for Supabase, and invented accounts. Nothing here was run on a real iPhone, the live database or a real export. Those checks are listed as blocked.

## What changed

| Task | Before | Now |
|---|---|---|
| FC-01 | With Instagram selected, Clean showed Sort (60) and Doesn’t fit (11) | Heading, tabs, counts, search, queue and bulk actions all follow the platform |
| FC-02 | A score with no sum behind it | A full breakdown that adds up, and a goal marked as a projection |
| FC-03 | Name guesses looked as sure as known accounts | Each label shows what it rests on. Name-only labels say “Might fit” and never enter the queue in bulk |
| FC-04 | Keep only | Protect per account and platform, plus an optional rule for accounts that follow you back |
| FC-05 | “Unfollow” only added to a list | “Queue unfollow”, Skip, Open next, and a separate “mark as unfollowed” |
| FC-06 | One date for both totals, so saving one refreshed both | Each total keeps its own date and source |
| FC-07 | Import showed totals only | Import shows what is new, kept, missing, repeated and rejected before anything changes |

## Browser journeys: 70 of 70 pass

Run with `python3 tests/browser/priority1.py <version 9 web folder>`.

| Task | Check | Expected | Actual | Result |
|---|---|---|---|---|
| FC-01 | Sample, all platforms: heading | 11 off-topic accounts | 11 off-topic accounts | Pass |
| FC-01 | Sample, all platforms: Sort tab | Sort (60) | Sort (60) | Pass |
| FC-01 | Home, Instagram: review button | Review 5 off-topic | Review 5 off-topic | Pass |
| FC-01 | Home, Instagram: no 60 or 11 shown | no | no | Pass |
| Layout | Queue and Keep sit clear of the dock at 390×844 | yes | yes | Pass |
| FC-01 | Clean, Instagram: heading, Sort, Off-topic | 5 off-topic accounts on Instagram, Sort (26), Off-topic (5) | 5 off-topic accounts on Instagram, Sort (26), Off-topic (5) | Pass |
| FC-01 | Clean, Instagram: no (60) or (11) | no | no | Pass |
| FC-01 | Category counts add up to All | 26 | 26 | Pass |
| FC-01 | Bulk queue: tab and platform | Queue (5), yes | Queue (5), yes | Pass |
| FC-01 | Six others stay unqueued across platforms | Off-topic (6), Queue (5) | Off-topic (6), Queue (5) | Pass |
| FC-01 | The five queued IDs | ig:exposed.daily, ig:instant.riches, ig:tea.spill.tz, ig:umbea.express, ig:who.dated.who | ig:exposed.daily, ig:instant.riches, ig:tea.spill.tz, ig:umbea.express, ig:who.dated.who | Pass |
| FC-01 | TikTok queue is empty | Queue (0) | Queue (0) | Pass |
| FC-01 | Undo restores the set | Sort (26), Off-topic (5), Queue (0) | Sort (26), Off-topic (5), Queue (0) | Pass |
| Layout | Selected tabs stay highlighted while searching | yes | yes | Pass |
| FC-01 | Search on Instagram: heading matches rows | 5 accounts to review on Instagram | 5 accounts to review on Instagram | Pass |
| FC-02 | Breakdown | yes | yes | Pass |
| FC-02 | Projection | Could reach 56% Only if all 11 off-topic accounts leave. This is a projection. You’re at 45% now. | Could reach 56% Only if all 11 off-topic accounts leave. This is a projection. You’re at 45% now. | Pass |
| FC-02 | Headline | 45% of the accounts you follow fit you | 45% of the accounts you follow fit you | Pass |
| FC-05 | Skip moves on without deciding | yes, Sort (60) | yes, Sort (60) | Pass |
| FC-05 | Swipe hint matches the buttons | yes | yes | Pass |
| FC-05 | Swipe left queues | Queue (1) | Queue (1) | Pass |
| FC-05 | Open next asks, and decides nothing | yes, yes | yes, yes | Pass |
| Layout | Selected tabs stay highlighted after Open next | yes | yes | Pass |
| FC-05 | Skipping in the queue keeps it queued | Queue (1) | Queue (1) | Pass |
| FC-05 | Only “mark as unfollowed” completes it | yes, yes | yes, yes | Pass |
| FC-05 | Undo returns it to the queue | Queue (1) | Queue (1) | Pass |
| FC-05 | Platform totals unchanged, no tab opened | Following not set, Followers not set, 26 in your list: 5 off-topic, 4 follow you, Following not set, Followers not set, 16 in your list: 4 off-topic, 1 follows you, Following not set, Followers not set, 13 in your list: 2 off-topi | Following not set, Followers not set, 26 in your list: 5 off-topic, 4 follow you, Following not set, Followers not set, 16 in your list: 4 off-topic, 1 follows you, Following not set, Followers not set, 13 in your list: 2 off-topi | Pass |
| FC-05 | Old wording is gone | no | no | Pass |
| FC-07 | Version 9 workspace opens with its decisions | Queue (1), Kept (1), 1 of 2 marked | Queue (1), Kept (1), 1 of 2 marked | Pass |
| FC-03 | Exact official username | openai, Fits, dir | openai, Fits, dir | Pass |
| FC-03 | Lookalike gets nothing | OpenAI, Needs review, guess | OpenAI, Needs review, guess | Pass |
| FC-03 | Fiona Apple is a name hint only | Fiona Apple, Might fit, hint | Fiona Apple, Might fit, hint | Pass |
| FC-03 | Mixed account shows both reasons | Needs review Mixed: AI is on your more list, but Gossip is on your less list. | Needs review Mixed: AI is on your more list, but Gossip is on your less list. | Pass |
| FC-03 | Bulk skips the hint and the mixed account | ig:gossip.two: queue, x:gossip_one: queue, ig:gossip.hint: not queued, ig:mix.one: not queued | ig:gossip.two: queue, x:gossip_one: queue, ig:gossip.hint: not queued, ig:mix.one: not queued | Pass |
| FC-03 | Correct topic is saved as yours | AI, 1, you | AI, 1, you | Pass |
| FC-03 | Undo brings back the AI label | Gossip, 2, none | Gossip, 2, none | Pass |
| FC-04 | Protecting takes it off the queue | Queue (0), Kept (2) | Queue (0), Kept (2) | Pass |
| FC-04 | Still protected after a reload | yes | yes | Pass |
| FC-04 | After preference edits: not offered, and the X account with the same name is | no, yes | no, yes | Pass |
| FC-04 | Bulk leaves it alone | , 1, queue | , 1, queue | Pass |
| FC-07 | Preview: new, kept, confirmed, repeated, rejected | yes | yes | Pass |
| FC-07 | Cancel changes nothing | yes | yes | Pass |
| FC-07 | Malformed files are refused and change nothing | yes, yes, yes | yes, yes, yes | Pass |
| FC-07 | Import keeps protection, decisions and corrections | 1, keep, AI, 1, 13 | 1, keep, AI, 1, 13 | Pass |
| FC-07 | Second import preview: nothing new | yes | yes | Pass |
| FC-07 | Second import adds no duplicates and changes no account | yes | yes | Pass |
| FC-04 | Still protected after two imports | 1 | 1 | Pass |
| FC-04 | Unprotect: back in review, not queued | none, , yes | none, , yes | Pass |
| FC-04 | The follow-back rule is saved | true | true | Pass |
| FC-05 | The queue survives a reload | ig:gossip.two, x:gossip_one | ig:gossip.two, x:gossip_one | Pass |
| FC-06 | Followers keep day one, following shows day two | yes | yes | Pass |
| FC-06 | Empty boxes change nothing | Instagram 380 following Typed by you, Dec 23, 2025 1,240 followers Typed by you, Dec 22, 2025 1 in your list: 0 off-topic, 0 follow you | Instagram 380 following Typed by you, Dec 23, 2025 1,240 followers Typed by you, Dec 22, 2025 1 in your list: 0 off-topic, 0 follow you | Pass |
| FC-06 | Zero stays zero, unknown stays “not set” | yes, yes | yes, yes | Pass |
| FC-06 | A failed read keeps the last valid date | {"ig": [{"at": 1766380000000, "src": "Typed by you", "fol": 386, "folAt": 1766380000000, "folSrc": "Typed by you", "fans": 1240, "fansAt": 1766380000000, "fansSrc": "Typed by you"}, {"at": 1766466400000, "src": "Typed by you", "fo | {"ig": [{"at": 1766380000000, "src": "Typed by you", "fol": 386, "folAt": 1766380000000, "folSrc": "Typed by you", "fans": 1240, "fansAt": 1766380000000, "fansSrc": "Typed by you"}, {"at": 1766466400000, "src": "Typed by you", "fo | Pass |
| FC-06 | Queueing never changes a total | {"ig": [{"at": 1766380000000, "src": "Typed by you", "fol": 386, "folAt": 1766380000000, "folSrc": "Typed by you", "fans": 1240, "fansAt": 1766380000000, "fansSrc": "Typed by you"}, {"at": 1766466400000, "src": "Typed by you", "fo | {"ig": [{"at": 1766380000000, "src": "Typed by you", "fol": 386, "folAt": 1766380000000, "folSrc": "Typed by you", "fans": 1240, "fansAt": 1766380000000, "fansSrc": "Typed by you"}, {"at": 1766466400000, "src": "Typed by you", "fo | Pass |
| FC-07 | A backup restores into an empty workspace unchanged | yes | yes | Pass |
| FC-07 | A wrong backup file is refused | yes, yes | yes, yes | Pass |
| FC-03 | Before reading: what leaves the device is stated | yes | yes | Pass |
| FC-03 | AI read one unread account and left the others alone | unread.one, Books, person, Gossip | unread.one, Books, person, Gossip | Pass |
| Rollback | Version 9 opens the new data, with the queue intact | yes | yes | Pass |
| Rollback | Version 9 keeps the new protection rule when it saves | yes | yes | Pass |
| Layout | No sideways scrolling at 360×740, light | 0 | 0 | Pass |
| Layout | No sideways scrolling at 360×740, dark | 0 | 0 | Pass |
| Layout | No sideways scrolling at 375×812, light | 0 | 0 | Pass |
| Layout | No sideways scrolling at 375×812, dark | 0 | 0 | Pass |
| Layout | No sideways scrolling at 390×844, light | 0 | 0 | Pass |
| Layout | No sideways scrolling at 390×844, dark | 0 | 0 | Pass |
| Layout | No sideways scrolling at 1280×860, light | 0 | 0 | Pass |
| Layout | No sideways scrolling at 1280×860, dark | 0 | 0 | Pass |
| All | No page errors | none | none | Pass |

## Other tests

| Test | Result |
|---|---|
| `node --test`: scoring, evidence, protection, totals, imports, AI server, database rules | 36 of 36 pass |
| Reading four generated screenshots on the device | 40 of 44 usernames right, same as version 9. No image was uploaded |
| `tests/restore-check.sh`: an encrypted sample backup restored into an empty local PostgreSQL 16 | Pass, contents identical |

## Blocked

| Check | Needs |
|---|---|
| FC-07, real Instagram export | The owner importing a real export on this version and comparing totals |
| FC-07, restoring a real nightly backup | This branch merged, then **Test the newest backup** run from the Actions tab. It prints row counts only |
| Physical iPhone, Safari and installed app | The owner’s phone, after a release |
| A signed-in workspace on the live Supabase project | A release, because sign-in only returns to the published address |

## Choices to review

1. **Name hints still count in the fit score**, because the brief says to keep the current formula. The breakdown says how many there are. Leaving them out would lower the score.
2. **“Friends or favourites”** became Protect for favourites, and the follow-back rule for friends. Accounts covered by the rule count as personal, so they are left out of the score.
3. **A kept personal account now counts as personal**, not as kept, so no account counts twice.
4. **The official list is short**: OpenAI, ChatGPT, Claude, Anthropic and Gemini, only where an official page or launch announcement confirms the username.
5. Decisions, protection and corrections now stay saved when an account is missing from a later complete import.

## Data and rollback

No database change. New fields sit beside the old ones in each saved account: `pr` (protected), `o` (label before a correction), `km` (marked by the person), `s` (official list), and dates and sources for each total. Version 9 opened a workspace saved by this branch and kept the new settings. To roll back, revert the merge commit and run **Publish website**.

## Screens

![Clean and queue](before-after-1.jpg)
![Account and totals](before-after-2.jpg)
![New screens](new-screens-1.jpg)
![New screens](new-screens-2.jpg)
