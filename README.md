# Feed Cleanser

Review Instagram, Threads, TikTok and X following lists on a phone or computer. No build step or API key is required.

## Try it

Run `python3 -m http.server 8080 --directory dist` and open http://localhost:8080. For iPhone Home Screen use, serve the contents of dist over HTTPS, open in Safari, choose Share and Add to Home Screen. The web app requires connectivity to load. For tests, run `node test.cjs`.

## Review a list

Edit the two preference lists first. Put your highest priorities first. Import one platform at a time. Use a plain text file or simple comma-separated rows with no embedded commas in fields. The first real import replaces demo activity. Later imports merge by platform and handle.

```
handle,topic
example_one,Football,Books
example_two,Gossip
example_three
```

Topic matches ignore case. Mixed or missing evidence prompts review. Open a profile to check the person and make any changes in the platform. Recording a decision does not change your social accounts. Protect accounts to keep them outside cleanup suggestions. Undo an earlier decision in Activity to reconsider it.

## How it works

- In Review, paste permitted English bio or post text into Analyze. A small multinomial naive Bayes model uses bundled training examples and exact preference phrases. Check proposed tags before saving. Short text, negation and unfamiliar topics can lead to errors.
- Discover ranks a built-in directory by matching tags and preference order. Profiles and handles may change. External searches send the selected query to that platform.
- Alignment = aligned / (aligned + off-topic). Protected, unclear and mixed accounts are excluded. This estimates following composition, not actual feed impressions.
- Audit saves a snapshot on the first visit each month with real data. Update the current month manually after making changes. Months without visits have no snapshot.
- Preferences, handles, decisions and snapshots stay in browser local storage. Pasted analysis text is not stored. Manage data clears this browser's records. Clearing site data or changing browsers may lose history. There is no live social account connection, background collection or automatic unfollowing.
