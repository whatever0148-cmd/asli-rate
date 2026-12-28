# Data

- `dev.jsonl`: real loan ads read while the reader was being built. It was fitted to these, so its score on them means little.
- `test.jsonl`: 92 real loan ads collected after the first freeze (`7f0e2d0`). Later used to fix bugs.
- `test2.jsonl`: 46 more, collected after the second freeze (`8dff0b7`).

Up to four examples were taken from each page, in page order. Kept out: examples already in `dev.jsonl` on another site, price ranges, and examples with no payment or total.

Each line: `src` (page), `c` (country), `text` (the offer), `apr` (what the lender publishes, or null), `g` (the terms read from the ad outside the app, used as the answer key: `p` money received, `n` payments, `f` how often, `pay` each payment, `last` a different last payment, or `total` and `days` for a single repayment). `needsPct` marks offers that can't be worked out once percentages are hidden.
Table rows from web pages are written as "heading: value | heading: value".
