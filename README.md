# Feed Cleanser 9

See who you follow on Instagram, TikTok, X and Threads, and keep the feed you want. A website with its own login. No social media passwords, and no automatic unfollowing.

| Folder | What it is |
|---|---|
| `web/` | The website. Plain files with no build step. |
| `supabase/migrations/` | The database: who may read what, and the daily AI allowance. |
| `supabase/functions/ai/` | The small server that keeps the AI keys secret. |
| `tests/` | Checks for the database rules and the AI server. |
| `dist/`, `test.cjs` | Feed Cleanser 7, kept as it was until version 9 has replaced it. |

## Set it up

1. **Supabase.** Create a free project at supabase.com. In SQL Editor, run the files in `supabase/migrations/` in order.
2. **Website settings.** Copy the Project URL and the publishable (anon) key into `web/config.js`. Both are safe to publish. Never put the `service_role` key there.
3. **Google sign-in.** In Google Cloud, create an OAuth web client with the redirect address shown in Supabase under Authentication, Providers, Google. Paste the client ID and secret into Supabase.
4. **Addresses.** In Supabase, Authentication, URL Configuration, set Site URL to your website and add it to Redirect URLs.
5. **AI keys.** Create a key at console.groq.com and turn on Zero Data Retention in its Data Controls.
6. **AI server.** Install the Supabase CLI, then run:
   ```sh
   supabase login
   supabase link --project-ref YOUR_PROJECT_REF
   supabase secrets set --env-file .env.secrets
   supabase functions deploy ai
   ```
   `.env.secrets` stays on your computer (it is in `.gitignore`):
   ```
   GROQ_API_KEY=
   ALLOWED_ORIGINS=https://YOUR-NAME.github.io
   DAILY_LIMIT=30
   ```
7. **Email codes.** Supabase's own email sender is for testing: 2 an hour, and only to your team. Add an email service under Authentication, SMTP. Then put `{{ .Token }}` in the Magic Link and Confirm signup templates so people get a code.
8. **Publish.** In GitHub, Settings, Pages, choose GitHub Actions. Then run **Publish website** from the Actions tab. GitHub shows it there once this branch is merged into `main`.
9. **Backups.** Add the `SUPABASE_DB_URL` and `BACKUP_PASSPHRASE` secrets, and run **Nightly backup** once to test it.

## Settings for the AI server

| Name | Default | Meaning |
|---|---|---|
| `GROQ_MODELS` | `openai/gpt-oss-120b,qwen/qwen3.8-27b,openai/gpt-oss-20b` | Tried in this order. Each has its own free allowance. |
| `ALLOWED_ORIGINS` | `https://aj-mushi.github.io` | The only website that may use the AI server. |
| `DAILY_LIMIT` | `30` | AI requests per person per day. The database allows 30 at most, whatever is set here. One request reads up to 25 accounts. Waits for a busy AI do not count. |

## Before inviting the public

- Free allowances are shared by everyone. See the current numbers at console.groq.com/settings/limits.
- Gemini's free tier was left out on purpose. Google's terms say not to send it personal information, let reviewers read what is sent, require a paid plan for apps offered in the EEA, the UK and Switzerland, and rule out apps likely to be used by under-18s.
- Screenshots are read in the browser with Tesseract (`web/shots.js`, `web/vendor/ocr`). People check the usernames before importing.
- A free Supabase project pauses after a week with too little activity.

## Tests

```sh
npm install --no-save @electric-sql/pglite axe-core
node --test tests/*.test.mjs
pip install playwright && playwright install chromium webkit
for t in know preview start totals mix taps full lang main review; do python3 tests/browser/$t.py; done
ENGINE=webkit python3 tests/browser/main.py   # the same browser engine as iPhone
```

`full.py` uses every control in the app and fails if one is never tried. GitHub runs all of these on each pull request. `priority1.py` and `priority2.py` cover the earlier app at `classic.html`.

To check that backups can be opened, run **Test the newest backup** from the Actions tab. It restores into a throwaway database and prints row counts only.
