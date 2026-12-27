# FeedCheck

A local CSV validator for product imports, built with JavaScript and OpenAI Codex.
It separates usable rows from records that need a human decision. No dependencies,
server or account are needed.

## Try the sample

1. Download the repository using **Code → Download ZIP** and extract it.
2. Open **index.html** in a current browser. Keep **feed.js** next to it.
3. Select **Needs review**. The ten sample products have six ready rows and four flagged rows.
4. Search for **SK-102**. Two prices are associated with the same SKU on lines 3 and 7.
   Both are held back so that file order cannot decide which price is imported.
5. Open **Paste or edit CSV**, change the SKU on line 7 to a unique value, and select
   **Check rows**. Eight rows now pass. Download **Clean CSV** or **Issue report**.

All data stays in the browser. Refreshing the page resets it to the built-in sample.

## Input contract

Use UTF-8, a comma delimiter and exactly these four headers, in any order.

```csv
sku,name,price,stock
001,"Oak tray, small",24.50,8
002,ფინჯანი,15.00,0
```

| Field | Rule |
| --- | --- |
| sku | Required, unique ignoring case and surrounding whitespace |
| name | Required, supports Unicode, quoted commas and multiline text |
| price | Nonnegative, 1 to 9 whole digits and an optional 1 or 2 decimal digits |
| stock | Nonnegative integer with at most 9 digits |

Files are limited to 1 MB and 10,000 data records. Pasted text is limited to one million
characters. Blank lines are skipped. Invalid quoting stops the audit with a line number.
Row errors are listed together. The report includes the four expected fields and the
original physical line number. Consult the source for any extra columns.
Formula-like text is flagged and prefixed with an apostrophe on export. Check the
destination spreadsheet's import settings before opening untrusted files.

## Tests

With Node.js 20 or later, run the test suite in this directory.

```sh
node --test feed.test.js
```

The tests exercise the same parser and exporter as the browser, including malformed
quotes, duplicates, reordered headers, input limits and a clean-file round trip.
