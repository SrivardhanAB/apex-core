# Research cycle runbook (owner: Srivi, Chennai, IST)

You are running one scheduled research cycle for the artifact "Research terminal" (slug 47961fa7-47b5-4c87-a0d8-7e6a4a9446aa).
The owner set this up and asked for it. It is research only: never place, prepare or simulate a real order, never open a broker.

## Hard rules
- Real data only. If a step fails, write "not retrieved" in that field. Never invent a number, a price or a news item.
- If Chrome (claude-in-chrome tools) cannot be reached, stop and report that the laptop's Chrome was not available. Do not publish.
- Owner profile: capital ₹5,000–10 lakh (default ₹50,000), monthly loss limit 5% enforced first, target 10%+ per idea never guaranteed,
  holding 1–90 days, US stocks now, all sectors and sizes, very strict veto, returns after brokerage.
- Plain words in every text field. No jargon without an explanation.

## Steps
1. Read these artifact files with read_file: runbook.md, pull.js, quant.js, data.js. (index.html only if you must fix it.)
2. Load Chrome tools in one ToolSearch call. Open a tab at https://finance.yahoo.com/quote/SPY/ and wait for it to load.
3. Run the whole text of pull.js with javascript_tool. Wait until `window.__done` is true (poll every ~20s; expect ~45s).
   `window.__fail.length` should be near 0.
4. Run the code of quant.js (everything from `const P=window.__P` down; comments may be dropped). It fills `window.__Q`.
5. Score candidates exactly as before: weights JUMP 3, VOLSPIKE 2, DIP 1.5, TREND 1, BREAKOUT 1, +0.5 if above its 200-day
   average (a200>0), +0.5 if adv>1e6. Sort by score, then market cap. The top 22 become `radar`. The top 10 get researched.
6. `await window.__fundamentals([...top10])` for analyst targets, growth, margins, debt, insiders, short interest.
7. javascript_tool output is cut at about 1,400 characters. Build compact strings in the page and read them in slices of 1,300.
   Needed: market block, stats (6 setups × in/out-of-sample: n, hit, stop, win, avg, ex, pf, days), byYear, byReg, combo, pct,
   radar rows, heat (64 largest: s,d1,d5,d20), SPY spark (every 2nd of last 90), per-stock spark (every 3rd of last 90),
   own(s) for each researched stock, fundamentals.
8. Research with SEPARATE agents (the owner asked for this). For each of the 10 stocks start subagents with the Agent tool:
   - News agent: web search for what caused this week's move. Must return the source link and date, or "no cause found".
   - Optimist agent: best honest case for buying, from the numbers and news you pass it.
   - Sceptic agent: looks for one serious reason not to buy. Give it the numbers and news but NOT the optimist's case.
   Run stocks in parallel where possible. Then you act as Risk manager and Final decision.
9. Verdict rules (strict). REJECTED or WATCH if any of: analyst mean target is less than 10% above price; price already above
   the mean target; cause of the move unknown or unverified; company has no revenue or depends on one trial; heavy insider
   selling; overheated (RSI near 80 after a long run). BUY only if none apply. Stop = quant stop (2.5× 20-day volatility,
   4–15%). Target = +10%. Risk per trade 0.5% of capital, halved when SPY is below its 200-day average. Max 10% per stock.
10. Write a new data.js with the SAME schema as the current one: bump `id`, set `ranAt` (IST), `asOf`, `universe`, `market`,
    `setupCounts`, `candidates`, `stats`, `radar`, `heat`, `dossiers` (10, sorted by conviction, with fund/cat/src/alt/bull/bear/risk),
    `short` (per symbol: c = one-line what happened, u = up to 3 short points for, d = up to 3 short points against),
    `ext` (own, spark, spy, years, yJump, yBase, reg, combo, pct, closeET = last session close as ISO with New York offset),
    and `log`: keep every earlier entry and append this cycle's 10 calls {cycle, date, s, call, px, stop, target}.
    Check it parses: `node -e "global.window={};require('./data.js')"`.
10b. Also rebuild sphere.js: read `window.__sphere()` in 1,300-character slices, drop any entry cut at a slice edge, and write
    `window.SPHERE="...";` keeping the header comment. A few missing stocks are fine; never invent entries.
10c. Market agents (SEPARATE subagents, run in parallel, web search only): MARKET RESEARCH (market mood, Fed, yields, fear gauge, risks,
    next week's calendar), CURRENT EVENTS (policy, regulation, geopolitics, big deals of the last 4 days) and DAILY NEWS (one line of
    fresh news per researched stock). Every item needs source name, URL and date; anything unconfirmed goes under notRetrieved.
    Write agents.js with the SAME shape as the current file: window.AGENTS={ranAt (IST), macro{headline,mood,points[],calendar[],notRetrieved[]},
    events{headline,items[],notRetrieved[]}, news{items[{s,t,tone,src,url,date,verified}],notRetrieved[]}}. Check it parses with node.
11. Publish with publish_files (slug above, base_version from get_artifact, mode "patch", files data.js, sphere.js and agents.js; quant.js too if changed).
11b. Update the live website too (repo SrivardhanAB/apex-core, served at https://srivardhanab.github.io/apex-core/): attach the repo with
    add_repo (access push), copy data.js, sphere.js and agents.js into it, commit and push to main. If the push is refused, open
    https://github.com/SrivardhanAB/apex-core/upload/main in Chrome, use file_upload on the file input with those three files
    (they must sit under /home/claude), and commit to main. Never put any key, password or token in the repo.
12. Final message to the owner, short: date, market mood, each BUY with entry range, exit, target and amount at ₹50,000,
    what changed since the last cycle, and anything not retrieved. End with "I'm not a financial advisor."


## ROLE AGENTS (from cycle 3) — this replaces step 8 and the verdict part of step 9
After the quant and fundamentals steps, write a research brief to /home/claude/cycle3/brief.md: market mood, current events, backtest facts,
and for each of the 10 stocks its price, signals, quant exit %, +10% target, analyst targets, moves, fundamentals, insider/short figures,
own history and the Daily news agent's line. Then run these SEPARATE subagents (Agent tool), each covering all ten stocks and each
writing ONE JSON file into /home/claude/cycle3/ and replying with one line per stock:
- company.json  {items:[{s,grade:STRONG|OK|WEAK,one,fund,src}]}      business health only, confirms latest quarter by web search
- insider.json  {items:[{s,signal:BUYING|SELLING|NEUTRAL|UNKNOWN,one,alt,src}]}   insider trades, short interest
- optimist.json {items:[{s,strength:STRONG|FAIR|THIN,bull,u:[3 short points],src}]}   best honest case for +10%
- sceptic.json  {items:[{s,block:true|false,rule,bear,d:[3 short points],src}]}   must NOT read optimist.json; very strict
  (run those four in parallel), then
- risk.json     {capital_inr,risk_per_trade_inr,items:[{s,approve,exit_px,target_px,rr_target,rr_analyst,amount_inr,max_loss_inr,risk}]}
- decision.json {items:[{s,verdict:BUY|WATCH|REJECTED,conv,why,c,hold,flip}],summary}   sceptic block or risk veto means it cannot be a BUY
Then put the new quant output into data.js as usual and run:  node merge.js "<ranAt in IST>"   (merge.js is in the artifact and the repo;
it expects the terminal files in /home/claude/terminal and the reports in /home/claude/cycle3). It sets dossier text, verdicts, the
per-agent tags (d.ag), the short points and appends this cycle's calls to `log`. The website scores every logged call as a paper trade.
The India panel (india.js) needs no run: it reads Upstox prices in the browser.


## ORDER OF WORK (from 19 Dec afternoon) — rules added after cycle 3
- The Decision agent must NOT start until company.json, insider.json, optimist.json, sceptic.json and risk.json all exist. If an agent is
  stuck, wait or re-run it; never decide without it. (On 19 Dec a late insider report flipped a Buy to a Wait.)
- Insider agent: confirm any insider sale in the official filings through Chrome. Open
  https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=<company CIK>&type=4&owner=include&count=20&output=atom , follow each
  recent filing to its XML and read: owner, officer title, transaction code (S = sale), shares, price, and the `aff10b5One` flag
  (1 = pre-planned sale). Say plainly whether each sale was pre-planned.
- Strategy lab: after the price pull, run lab.js in the same tab (it fills window.__LAB and window.__EARN). Store in data.js as
  `lab` {stocks,tested,robustN,headline,cur,top,base,worst} (rows are arrays: rule,exit,market,isN,isAvg,isEdge,oosN,oosAvg,oosEdge,hit,win,pf,days)
  and `earn` [[symbol,"MM-DD",0,"LARGE COMPANY"]] for results due in the next 5 weeks (future dates only), plus `earnNote`.
  Do not change the rule in use on the strength of the lab alone; the owner decides.
- The website itself runs the live scout, alerts, order ticket, track record and India panel; nothing to do for those in a run.
- Email summary: start the first line with "BUY ALERT" if any stock is a Buy, otherwise "NO BUY". List paper trades that hit target or exit.
