# Data

- `dev.jsonl`: real loan ads read while the reader was being built. It was fitted to these, so its score on them means little.
- `test.jsonl`: 92 real loan ads collected after the first freeze (`7f0e2d0`). Later used to fix bugs.
- `test2.jsonl`: 46 more, collected after the second freeze (`8dff0b7`).
- `test3.jsonl`: 214 more, collected after the third freeze (`7de7fd2`).
- `test4.jsonl`: 221 more, collected after the fourth freeze (`ef84360`). **This is the score to quote.** The files above are practice material now.
- `chatbot.jsonl`: the second reading of each test ad, with the chatbot's own estimate of the rate.
- `not-scored.jsonl`: examples left out of tests 3 and 4, each with the reason.

Up to four examples were taken from each page, in page order. Kept out: examples already in `dev.jsonl` on another site, price ranges, and examples with no payment or total.

Each line: `src` (page), `c` (country), `text` (the offer), `apr` (what the lender publishes, or null), `g` (the terms read from the ad outside the app, used as the answer key: `p` money received, `n` payments, `f` how often, `pay` each payment, `last` a different last payment, or `total` and `days` for a single repayment). `needsPct` marks offers that can't be worked out once percentages are hidden.
Table rows from web pages are written as "heading: value | heading: value".
- `practice.jsonl`: 140 invented offers written by an AI assistant that never saw the reader, used to find weak spots before the third freeze. Not a test.

## The third test, written down before it was collected
The reader is frozen in the commit that adds this paragraph. Everything above is now practice material.
1. Three AI assistants that haven't seen the reader's code collect loan examples from websites that aren't in `dev`, `test` or `test2`: one for the UK, Ireland and the eurozone, one for the US, Canada, Australia and New Zealand, one for South Asia, Africa and Southeast Asia. At most 4 per website, in page order, copied as printed.
2. Each example must state enough for a careful person to work out one rate. An example that doesn't is kept in a separate list and isn't scored.
3. A second assistant reads the terms again without seeing the first one's answer. Where the two disagree, the ad is read a third time from its source before any score is looked at.
4. Same rule for "right" as before: within 0.5 points, or 2% of very high rates, with every percentage hidden. The result is reported whatever it is, and the reader isn't changed after it.

## What happened, and the fourth test
The third test gave 148 of 214 (commit `3e43687`, `eval/results-third-freeze.json`). The version before it gets 135 on the same ads. The misses were then studied and fixed, so those 214 ads are practice material now.

The reader is frozen again in the commit that adds this paragraph. The fourth test follows the same four rules, on websites that aren't in any earlier set. Its result is the one to quote for the version in this repo, whatever it is, and `src/` doesn't change after it.

Settled before the fourth test was scored: 227 ads were collected (two repeats already dropped). The two readings agreed on 215. Of the other 12, three contradict themselves or need a guess and three need a percentage that the test hides, so those six are in `not-scored.jsonl` with the reason. For the other six the first reading was kept, because the lender's own published rate or wording supports it. That leaves 221.

**Result: 181 of 221** (`eval/results-fourth-freeze.json`, every ad in `eval/outcomes.json`). Earlier versions on the same 221 ads: 156 (`8dff0b7`) and 166 (`7de7fd2`).
