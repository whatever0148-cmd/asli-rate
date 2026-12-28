# Data

- `dev.jsonl`: real loan ads read while the reader was being built. It was fitted to these, so its score on them means little.
- `test.jsonl`: real loan ads collected after the reader was frozen. See the git history: the freeze commit has no test file.

Each line: `src` (page), `c` (country), `text` (the offer), `apr` (what the lender publishes, or null), `g` (the terms worked out by hand: `p` money received, `n` payments, `f` how often, `pay` each payment, `last` a different last payment, or `total` and `days` for a single repayment). `needsPct` marks offers that can't be worked out once percentages are hidden.
Table rows from web pages are written as "heading: value | heading: value".
