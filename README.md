<p align="center"><img src="logo.svg" width="84" alt="Asli Rate logo"></p>

# Asli Rate

Paste a loan offer. See what it really costs a year, or what the offer isn't telling you.

*Asli* means "real" in Urdu and Hindi. A loan app says 36%, takes a fee out of your money first, and the true rate is 57%. Asli Rate reads the offer, checks that its numbers agree, works out the yearly rate, and says "can't tell" when something important isn't written down. It runs in the browser: no server, no account, no key.

**Live page:** https://whatever0148-cmd.github.io/asli-rate/

![Asli Rate reading a loan app offer: the ad says 36%, the real rate is 56.8%](docs/1-check-an-offer.png)

## Run it
Needs Node 18 or newer. There's nothing to install.
```
npm start          # the page, at http://localhost:8080
npm test           # 31 checks
npm run eval       # the second test below, about a second
npm run read -- "Borrow £300 over 3 months, 3 monthly payments of £152.65"
```

## Does it work?
Lenders publish worked examples, and many countries make them print the APR. That gives a real answer key that nobody on this project wrote.

1. The reader was trained only on made-up offers and tuned on 34 real ads. Then it was frozen: commit `7f0e2d0`, which has no test file.
2. After that, 92 real ads were collected from 45 websites. **Every percent sign was hidden**, so the rate had to come from the money.
3. The misses were fixed and the reader was frozen again (`8dff0b7`). Then 46 more ads were collected from 26 websites. That is the version in this repo.

| Right, against the APR worked out separately from each ad's own terms | First test, 92 ads | Second test, 46 ads | Both |
|---|---|---|---|
| Back of the envelope: cost ÷ amount ÷ years, given a perfect reading | 1 | 7 | 8 of 138 (6%) |
| Keyword reader, with the same money maths | 49 | 11 | 60 of 138 (43%) |
| Number reader without the money check | 83 | 34 | 117 of 138 (85%) |
| **Asli Rate** | **83** | **37** | **120 of 138 (87%)** |
| Asli Rate, when it shows no warning | 78 of 80 | 33 of 34 | 111 of 114 (97%) |

"Right" means within 0.5 percentage points, or within 2% of the figure for very high rates. That rule was in the first frozen commit. 95% ranges: 82 to 95% on the first test, 67 to 89% on the second.

The keyword reader gave no answer on 28 of its 78 misses and was wrong on 50. Asli Rate was wrong with no warning 3 times.

Against the APR the lender publishes, on the ads whose own numbers support it, the scores are 69 of 77 and 36 of 39.

**What the money check is worth.** It added 3 right answers in 138, which is little. Its real use is the warning: of the 24 answers it flagged or refused, 15 weren't right.

**19 of 135 published APRs don't follow from the numbers beside them.** In 17 of them the numbers cost more. The causes we could see are a plain interest rate labelled as the APR, a fee left out, and rounding. Two examples say 23% where the payments shown cost over 300%.

To repeat the tables: `npm run eval` for the second test. For the first, `git checkout 6c727dc && node eval/run.mjs test`. On today's version that first set gives 90 of 92, but it was used to fix bugs, so that isn't a test score. Every ad's outcome is in `eval/outcomes.json`.

## How it works
```mermaid
flowchart LR
  A[Offer text] --> B[Find every number<br/>money, %, time, counts]
  B --> C[Trained classifier<br/>what job does each number do?]
  C --> D[Try the likely readings together<br/>keep the one whose money adds up]
  D --> E[Cash flows]
  E --> F[Solve for the yearly rate]
  F --> G[One rate, a range,<br/>or 'can't tell' and what to ask]
```
- **Reader** (`src/roles.mjs`, `src/weights.mjs`): a softmax classifier over the words around each number, about 5,600 features, trained on 9,000 made-up offers. `npm run train` rebuilds it from the same seed.
- **Money check** (`src/read.mjs`): scores up to 400 readings at once. A reading gains when independent facts agree (payments × count = total, price − deposit = amount borrowed, borrowed − fee = money received) and loses when they clash.
- **Rate** (`src/apr.mjs`): finds the rate at which the payments are worth the money you received. UK and EU offers use the effective yearly rate, US, Indian and Pakistani offers use the rate per period times periods in a year. The page shows both.
- **Refusing**: when the offer doesn't say if interest is flat or reducing, or where a fee goes, you get a range and the question to ask.

A small model was used instead of a chatbot because it runs on the device, gives the same answer every time, and never sees a borrower's text. We haven't compared it with a large language model.

## Limits and risks
- It only knows what's written. A fee that the offer hides is missing from the answer too.
- Not covered: payments that start late, credit cards, overdrafts, rates that change later, and currencies other than £, $, €, ₹ and Rs. South African rand and Philippine peso ads were in the second test and it failed both.
- Three wrong answers in 138 came with no warning. The worst read "$2,411.09" as each payment when it was the total.
- Payments are assumed evenly spaced. Real due dates move very high rates a lot.
- "Adds up" means the offer agrees with itself. It says nothing about whether a lender is licensed.
- The ads were read through a web page reader that quotes text, and tables were typed as "heading: value". A few copying slips are possible. The terms used as the answer key were written down by the AI assistant that collected the ads, and no person has checked them yet.
- Most test ads are from the UK and US. India has 4, Canada 4, and there are none from Pakistan in the tests.
- This is a learning tool, not financial advice. Check the rate with the lender and read the agreement.

## Files
`data/` every ad with its source link and hand answers · `eval/` baselines and scoring · `train/` the offer maker and training · `tests/` · `index.html`, `app.js`, `styles.css` the page

## Credits
No outside code or libraries. Loan examples belong to the lenders listed in `data/`, quoted for testing. An AI coding assistant (Claude) wrote most of the code, collected the ads and drafted this page, under Ahmed's direction. MIT licence.
