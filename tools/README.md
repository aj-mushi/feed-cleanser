# The list of official accounts

`web/new/known/` lets the app recognise clubs, artists, media and brands on the phone, without sending a username anywhere. It comes from Wikidata (CC0).

1. Run the **Account directory** workflow. It puts the downloads on the `directory-data` branch.
2. `python3 tools/build-directory.py <downloads> web/new/known` writes the lookup files. Each record is a one-way code for a username and up to two kinds from `kinds.json`. Adult performers are left out.
3. `python3 tools/build-picks.py <downloads> web/new/known/picks.json` writes the accounts Discover can suggest: Tanzanian ones first, then the best known. People who have died, and politicians outside the Politics topic, are left out.
4. Run `tests/browser/know.py`. Raise `RECORDS` in `web/new/know.js` to have everyone's list checked again.
