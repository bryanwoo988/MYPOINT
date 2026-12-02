# End-to-end test

Runs the app against the Firebase emulator with several simulated users (owner, friend,
guest, stranger) and checks data safety, security rules and key UI behaviour.

```bash
npm i -g firebase-tools            # once
firebase emulators:start --only auth,firestore --project demo-mapnote   # in the repo root
python3 -m http.server 8765        # in another terminal, repo root
node test/e2e.js                   # needs Playwright + Chromium
```
