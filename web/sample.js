// Invented accounts shown until the first import. None of them is real, and none is ever saved.
const SAMPLE = `ig|kickoff.daily|Kickoff Daily|Football|Match previews and goals|1
x|pressing_trap|Pressing Trap|Football,Data & analytics|Tactics broken down with data|0
tt|mpira.leo|Mpira Leo|Football|Swahili football talk after every round|1
ig|coastal_derby|Coastal Derby|Football|Tanga and Dar match-day photos|0
x|xg_notebook|xG Notebook|Football,Data & analytics|Expected goals charts, weekly|0
tt|boots.and.bibs|Boots and Bibs|Football|Youth training drills|0
ig|the_away_end|The Away End|Football|Fan culture and travel|0
x|table_joins|Table Joins|Data & analytics,Programming|A SQL trick each morning|0
ig|dash.and.bar|Dash & Bar|Data & analytics|Dashboard makeovers|0
x|pivot_people|Pivot People|Data & analytics,Education|Spreadsheet lessons in threads|1
th|chart.crimes|Chart Crimes|Data & analytics,Comedy & memes|Bad charts, fixed|0
tt|excel.with.neema|Excel with Neema|Data & analytics,Education|Sixty-second Excel lessons|0
x|small_models|Small Models|AI|Running language models on laptops|0
th|prompt.kitchen|Prompt Kitchen|AI,Technology|Tested prompts and honest failures|0
x|paper_trail_ai|Paper Trail AI|AI,Science|One research paper a day|0
ig|robots.at.lunch|Robots at Lunch|AI,Comedy & memes|AI news in cartoons|0
tt|the.gadget.bench|The Gadget Bench|Technology|Long-term phone reviews|0
x|port_and_cable|Port & Cable|Technology|Hardware teardown threads|0
ig|desk.setup.ea|Desk Setup EA|Technology,Art & design|Workspaces across East Africa|0
th|open.source.tea|Open Source Tea|Programming,Technology|Maintainer interviews|0
ig|page.ninety|Page Ninety|Books|Reviews that stop at page 90|1
th|vitabu.club|Vitabu Club|Books|Swahili and English reading club|1
tt|spine.crackers|Spine Crackers|Books|Shelf tours and short reviews|0
ig|the.long.chapter|The Long Chapter|Books,Education|Nonfiction notes|0
ig|tea.spill.tz|Tea Spill TZ|Gossip|Celebrity rumours, hourly|0
ig|who.dated.who|Who Dated Who|Gossip|Relationship timelines|0
tt|red.carpet.whispers|Red Carpet Whispers|Gossip,Fashion & beauty|Outfits and rumours|0
ig|umbea.express|Umbea Express|Gossip,Drama|Local celebrity gossip|0
tt|you.wont.believe|You Won’t Believe|Clickbait|Shock headlines, no story|0
x|viral_right_now|Viral Right Now|Clickbait|Reposted clips with bait captions|0
tt|part.2.in.bio|Part 2 in Bio|Clickbait|Stories cut off on purpose|0
ig|exposed.daily|Exposed Daily|Drama,Gossip|Call-out posts|0
x|beef_report|Beef Report|Drama|Creator feuds, live-posted|0
tt|storytime.chaos|Storytime Chaos|Drama|Staged arguments|0
ig|instant.riches|Instant Riches|Clickbait,Money|Get-rich promises|0
ig|slow.travel.log|Slow Travel Log|Travel|Buses and ferries, no flights|0
ig|island.weekends|Island Weekends|Travel,Photography|Coast and reef trips|0
ig|street.f28|Street f/2.8|Photography|Street portraits|0
tt|pilau.lab|Pilau Lab|Food|Rice dishes, tested|0
ig|sunday.stew|Sunday Stew|Food|Family recipes|0
x|market_open_tz|Market Open TZ|Business,Money|Listed companies, plainly explained|0
ig|founder.receipts|Founder Receipts|Business|Real costs of small shops|0
tt|bongo.beats.box|Bongo Beats Box|Music|New singles each Friday|0
ig|vinyl.at.dusk|Vinyl at Dusk|Music|Record collecting|0
tt|five.am.lies|Five AM Lies|Motivation|Hustle quotes|0
ig|gym.logbook|Gym Logbook|Fitness|Training diaries|0
x|morning_wire|Morning Wire|News|Headlines at seven|0
tt|cel.shaded|Cel Shaded|Anime,Art & design|Animation frames explained|0
ig|panel.to.panel|Panel to Panel|Anime,Books|Manga recommendations|0
tt|controller.drift|Controller Drift|Gaming|Football game tactics|0
ig|flash.sale.hub|Flash Sale Hub|Shopping & promos|Daily promo codes|0
ig|gossip.gridiron|Gossip Gridiron|Football,Gossip|Transfer rumours and wives|0
x|ai_shocks_you|AI Shocks You|AI,Clickbait|Alarming AI headlines|0
ig|asha.m.example|Asha M.|*||1
ig|baraka_example|Baraka|*||1
th|juma.example|Juma|*||1
tt|neema.k.example|Neema K.|*||0
ig|studio_4417|studio_4417|?||0
tt|kx.archive|kx.archive|?||0
x|the_real_dm|the_real_dm|?||0`.split('\n').map((l, i) => {
  const [p, h, n, t, y, b] = l.split('|');
  return {p, h, n, y, f: 1, b: +b, k: t === '*' ? 'person' : 'public', c: t === '?' ? 1 : 3, t: /[*?]/.test(t) ? [] : t.split(','), g: ['o', 'o', 'm', 'f'][i % 4], r: ['TZ', 'TZ', 'KE', 'GB', 'US', 'NG', 'TZ'][i % 7]};
});
