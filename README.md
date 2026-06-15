# FXJournal

A personal Forex & Crypto trading journal built with React. Track trades, analyze performance, and review chart screenshots — all stored locally in your browser.

## Features
- Log trades across Forex majors, minors, exotics, metals & crypto pairs
- Track entry, SL, TP with auto-calculated Risk:Reward
- Upload chart screenshots per trade
- Dashboard with cumulative P&L curve, win/loss chart, and P&L by pair
- CSV export for backup
- All data stored in browser localStorage (private, no server)

## Local Development

```bash
npm install
npm run dev
```

## Deploy to GitHub Pages

This repo auto-deploys via GitHub Actions on every push to `main`.

1. Push this repo to GitHub
2. Go to **Settings → Pages**
3. Under **Source**, select **GitHub Actions**
4. Push any commit — your app will be live at `https://<your-username>.github.io/<repo-name>/`
