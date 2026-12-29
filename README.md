# Ashop ERP

ERP software for Ashop: sales, production, material purchase, stock, billing with Tally, reports.
A company website is included at `/website`.

## Run

```
npm install
npm run dev
```

Open http://localhost:3000. It opens the sign-in screen.

`npm run dev` is slow because it builds each screen when first opened. To show the software to someone, use `npm run fast`.

Logins (three profiles): `admin@ashopindia.com` (everything), `manager@ashopindia.com` (all operations and accounts, no settings), `sales@ashopindia.com` (sales team: book orders, sell from stock, own orders, customers, price list).
Password: `ADMIN_PASSWORD` in `.env.local`.

## Selling

- **New Sale**: choose "Make Order" or "Sell from Stock", tap products to add them (double tap removes), then confirm in the cart.
  A newly added product starts at 100 pieces (10 for other units); quantity and price are changed in the cart.
- **Sales History**: every order and stock sale, with filters and "Print Bill".
  An order that is not billed yet prints as a Proforma Invoice. A billed one prints as "Bill", or "Tax Invoice" once the company GSTIN is entered in Settings.
  Confirm bill numbering with the accountant: the app's numbers (BL-, CS-) are its own, and Tally's voucher number is printed beside them once saved.

## Customers

- **Customers**: search and filter the list; "Add Customer" opens its own window. The manager and admin can edit details.
- Tap a customer (there, in Customer Orders or in Sales History) to see their orders, stock sales and most bought products.
  The sales team sees only its own sales to that customer.

## Stock and purchases

- **Stock in Hand**: factory store and showroom side by side. "Move Stock" and "Use or Correct" show the new figures before saving.
- **Buy Material**: tap materials to fill the purchase slip, choose the supplier, save.
- **Purchase List**: each purchase shows Ordered, Material received, Saved in Tally. Stock is added when "Material Received" is pressed with the supplier's bill number.
- **Suppliers**: add, edit, call or WhatsApp, buy from them, and see everything bought from each.
- **Products and Prices**: a product photo is optional; without one a common Ashop picture is shown.

## Accounts and reports

- **Bills and Tally**: connection status, and every bill and purchase as "Needs attention", "Waiting" or "Saved in Tally".
- **Dashboard, Reports and Charts, Daily Report, Alerts, Stock History**: reports can be printed or downloaded for Excel.
- In the side menu, Ctrl+K finds a screen and the pin keeps one at the top.

## Data

No database. Records are local data:

- On your computer they are saved in `data/store.json`, and uploaded product photos in `data/photos`. Delete the `data` folder to return to the starting records.
- On Vercel they are held in memory only. New entries and photos can disappear whenever Vercel restarts or adds a server instance.

The starting records (customers, orders, stock, rates) are invented.

## Deploy on Vercel

```
npx vercel link
npx vercel env add ADMIN_PASSWORD production
npx vercel env add SESSION_SECRET production     (any long random text)
npx vercel --prod
```

Send the production address. Preview addresses ask for a Vercel login.

## Tally

The connector in `tally-connector/` runs on the computer with TallyPrime (HTTP server on port 9000).
Copy `config.example.json` to `config.json`, fill in the app address and `TALLY_CONNECTOR_KEY`, then run `start-connector.bat`.

**Not yet tested against a real TallyPrime.** Without the connector, each voucher can be downloaded as XML.

## Before real use

Real daily use needs permanent storage, which this version does not have on a hosted server.
Also confirm production stages, HSN codes and GST rates with the client.

## Tests

```
npm test
```

## Photos

Every photo is cut from the client's screenshots in `assets/originals` by `node scripts/prepare-images.mjs`.
