# Keep 'Em Coming

An offline iOS and Android app for waiters to keep track of what each table has ordered. English and Greek.

- **Tables** have a name, can be searched, and are opened and closed as often as needed. Each opening starts a fresh order; closed orders stay under the table and can be reopened if closed by mistake.
- **Orders** hold products with a price, quantity and notes. An order has to be marked as paid before the table can be closed. If more is ordered after paying, only the difference is shown as still to pay.
- **Catalogue**: every product entered on an order is remembered with its latest price (not its notes), so next time it takes one tap.
- Search ignores accents and upper/lower case: `καφες` finds `Καφές`.
- Everything is stored in SQLite on the phone. There is no server and no account.

## Run it

Built with [Expo](https://docs.expo.dev) (React Native, TypeScript). Needs Node 22.18 or newer.

```bash
npm install
npm start
```

Scan the QR code with the Expo Go app, or press `w` for a browser preview. While developing, the phone loads the app from your computer; only an installed build (below) works without a network.

```bash
npm test           # order, payment, catalogue, search and price rules
npm run typecheck
```

## Build it for phones

Expo builds in the cloud, so no Mac is needed. This requires a free Expo account, plus an Apple Developer account for iOS.

```bash
npx eas-cli@latest build --platform android --profile preview   # an APK to install directly
npx eas-cli@latest build --platform all --profile production    # for the App Store and Google Play
```

## Where things are

- `src/lib` – database, prices, search and translations. No React; covered by `tests/`.
- `src/components` – shared UI, colours and data hooks.
- `src/app` – one file per screen (Expo Router).
- `scripts/make-icons.py` – draws the icons in `assets/`.
