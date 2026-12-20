# FinPlan Kids — build spec

Goal: a kid-friendly (ages ~8–14) money app, sibling of FinPlan (`/home/claude/anthonybima/finplan`, read it for reuse).
Deliverable: a working Vite + React 18 + TypeScript PWA in `/home/claude/finplan-kids` that passes `npm run build` and `npm run build:web`.

## Must have (3 pillars)
1. **Budget jars** (Budgeting)
   - Monthly allowance/income in; jars: Spend, Save, Share, Invest (default 50/30/10/10, editable, must total 100).
   - Each transaction belongs to a jar + a category with an emoji (Snacks 🍫, Toys 🧸, Games 🎮, Books 📚, Transport 🚌, Gifts 🎁, Allowance 💰, Chores 🧹, Other ✨).
   - Jar view: big cartoon jars that fill up (animated fill level), "left this month", over-budget makes the penguin worried.
   - Savings goals (name, emoji, target, saved) with a progress bar + "weeks to go" at current saving rate; confetti when reached.
2. **Statement scan** (transactions from a bank/e-wallet statement)
   - Inputs: CSV/XLSX file, pasted text, PDF (text layer via pdfjs-dist), and photo/PDF via Claude API (user's own Anthropic key, stored in localStorage; model `claude-haiku-5-5` for reading, simple task).
   - REUSE FinPlan's parsers: copy and trim `src/lib/importer.ts` (CSV/XLSX header detection + mapping), `src/lib/estatement.ts` (PDF text lines → rows) and their helpers in `src/lib/format.ts` (parseAmount, parseDate…). Drop deps on fx/tenor/incomeSplit/holdings/types you don't need (inline small helpers). Keep Indonesian formats (15.250.000, DB/CR, 15,2jt, 250rb).
   - Review table: date, description, amount, in/out, auto-guessed jar + category (keyword rules: indomaret/alfamart → Snacks, gojek/grab → Transport, steam/roblox/playstore → Games, gramedia → Books…), tick to keep, duplicates skipped. Then save.
3. **Penguin Advisor** (invest by macro big picture, NO charts)
   - "Money weather" card: 4 macro dials the kid/parent can adjust, seeded with Dec 2026 Indonesia values: BI-Rate 6.25% (rising, hiked 16 Dec 2026), inflation 3.01% (Nov 2026), economic growth ~5%, rupiah weak (>18,000/USD), global rates rising (Fed 4.00–4.25%). Show "data as of 16 Dec 2026" and let a parent edit.
   - Weather metaphor: ☀️ sunny / ⛅ cloudy / 🌧 rainy / ❄️ blizzard, derived from the dials.
   - Rule-based advisor outputs an allocation among only 3 buckets: **Cash** (savings account / deposit), **Bonds** (e.g. government savings bonds ORI/SBR explained simply), **Stocks** (index funds). Inputs: macro dials + kid's goal horizon (short <1y / medium 1–5y / long 5y+) + risk quiz (3 cartoon questions).
     - Rules (keep simple, explain each in one kid-friendly sentence): rates high & rising → more cash/bonds ("banks pay more to keep your money"); inflation above rates → less cash ("prices grow faster than your savings"); growth strong → more stocks; long horizon → more stocks; short horizon → mostly cash. Clamp and normalise to 100.
   - Output: 3 animated piles (penguin stacks fish 🐟 per bucket) with %, plus "why" bullets and "Ask a grown-up before investing" note. Explicitly educational, not financial advice.
   - Optional "Ask Penguin" chat via Claude API (model `claude-sonnet-5-5`), system prompt: friendly penguin coach for kids, uses the app's numbers, no specific stock picks, encourages asking parents.
   - NO market charts, tickers, live prices, broker connections, news.

## Also
- Home: penguin greeting (name), total money, jars summary, top tip, next goal.
- Profiles: multiple kids on one device (name + avatar color), PIN optional for parent mode (parent edits macro dials, API key, jar %).
- Data: localStorage per profile, export/import JSON backup. No server in v1.
- Currency IDR default (Rp formatting), language toggle English / Bahasa Indonesia (all UI strings in one `i18n.ts`).
- PWA manifest + icons (penguin SVG), works offline except Claude calls.

## Theme
- Cartoon: rounded fonts (Baloo 2 / Nunito via self-hosted or system fallback; no external CDNs — CSP is 'self'), thick outlines, pastel ice blues + orange accents, big tap targets.
- Mascot: one original penguin drawn as inline SVG component `<Penguin mood="happy|worried|thinking|celebrate" />` with CSS animations (waddle, blink, flap, bounce). Snowfall background, jar fill wave, confetti. Respect `prefers-reduced-motion`.
- Mobile-first, bottom tab bar: Home · Jars · Scan · Advisor · Me.

## Engineering rules (DRY)
- One `money.ts` formatter (`formatMoney(n, lang)`), one store hook, one `Card`/`Button`/`Modal` set. No duplicate helpers; reuse FinPlan code instead of rewriting.
- Pure logic in `src/lib/*` with small node tests runnable via `npm test` (use `node --test` on compiled or `tsx`; keep deps minimal) for: advisor rules, statement parsing, jar math.
- Deps: react, react-dom, papaparse, xlsx (same SheetJS tgz as FinPlan), pdfjs-dist. Nothing for charts.
- Scripts like FinPlan: `dev`, `build`, `build:web` (copy FinPlan `scripts-gen-headers.cjs` pattern if simple; CSP connect-src 'self' https://api.anthropic.com).
