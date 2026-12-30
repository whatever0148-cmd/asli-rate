<p align="center"><img src="logo.svg" width="84" alt="Asli Rate logo"></p>

# Asli Rate

Paste a loan offer. See what it really costs a year, or what the offer isn't telling you.

*Asli* means "real" in Urdu and Hindi. A loan app says 36%, takes a fee out of your money first, and the true rate is 57%. Asli Rate reads the offer, checks that its numbers agree, works out the yearly rate, and says "can't tell" when something important isn't written down. It runs in the browser: no server, no account, no key, and what you paste stays on your phone.

**Try it:** download the code, run `npm start`, and open http://localhost:8080. There's nothing to install besides Node.

![Asli Rate reading a loan app offer: the ad says 36%, the real rate is 56.8%](docs/1-check-an-offer.png)

**Who it's for.** Someone holding a loan text, a shop's instalment plan or a car finance ad, on a cheap phone. In November 2026 Pakistan's regulator [cut the limit on small app loans](https://www.secp.gov.pk/wp-content/uploads/2026/11/november-18-.pdf) from 274% to 90% APR for new borrowers. That only protects people who can work out the APR, so the page does it and says when an offer is above the limit.

## Run it
Needs Node 18 or newer. There's nothing to install.
```
npm start          # the page, at http://localhost:8080
npm test           # 71 checks
npm run eval       # the final test below, a few seconds
npm run read -- "Loan Rs 20,000. Service charges Rs 3,000 deducted. Repay Rs 23,500 in 30 days."
```

## Does it work?
**On 221 real loan ads it had never seen, it got the yearly rate right 181 times (82%).** The ads come from 133 websites and apps in 21 countries. Every percent sign was hidden, so the rate had to come from the money.

| Final test, 221 ads | Right | 95% range |
|---|---|---|
| Back of the envelope: cost ÷ amount ÷ years, given a perfect reading | 49 (22%) | 17 to 28% |
| Keyword reader, with the same money maths | 71 (32%) | 24 to 41% |
| Asli Rate without the money check | 156 (71%) | 64 to 76% |
| **Asli Rate** | **181 (82%)** | **75 to 88%** |
| Asli Rate, when it shows no warning | 164 of 181 (91%) | 85 to 95% |
| A large chatbot (Claude), thinking it through, no calculator | 220 (99.5%) | |

"Right" means within 0.5 percentage points of the rate worked out from the ad's own terms, or within 2% of the figure for very high rates. That rule was in the first frozen commit. The keyword and Asli Rate ranges resample whole websites, because ads from one site look alike.

**The chatbot is better at reading.** We say so because it's the first thing a judge should ask. It needs a big model on someone's server, and the borrower has to send it the offer. The whole Asli Rate page is a 150 KB download that answers in about 12 thousandths of a second, works offline once the page is open, gives the same answer every time, and shows which number it took for what, so a person can fix it with a press. Its real weakness against the chatbot is unusual layouts. Two cautions: the answer key was also written by Claude, so the two may share mistakes, and this was one careful run, not an average.

### Four rounds, each on new ads
The reader was frozen in a commit before each set of ads was collected. After a test, its misses were studied and those ads became practice material.

| Round | Frozen at | New ads | Right |
|---|---|---|---|
| 1 | `7f0e2d0` | 92 | 83 (90%) |
| 2 | `8dff0b7` | 46 | 37 (80%) |
| 3 | `7de7fd2` | 214, much more varied | 148 (69%) |
| 4 | `ef84360` | 221, just as varied | **181 (82%)** |

The rounds had different ads, so the fair comparison is every version on the same final 221: round 2's version gets 156, round 3's 166, and this one 181. For round 4 the rules, the ads and the answer key were all committed (`684684a`) before the reader was run on them. `src/` hasn't changed since `ef84360`.

### Where it fails
| Region | Right |
|---|---|
| UK and Europe | 88 of 101 |
| US, Canada, Australia, New Zealand | 55 of 66 (New Zealand 4 of 12) |
| South Asia, Africa, Philippines | 38 of 54 (Pakistan 15 of 22, India 10 of 11) |

| Cause of the 40 misses | Ads |
|---|---|
| Shop and price tables: a label far from its number | 9 |
| One repayment or several, or a date it misread | 8 |
| A big final payment written in an unusual way | 6 |
| It couldn't tell if a fee was inside the payments, and gave a range | 5 |
| Pay-later plans | 4 |
| Several upfront fees in one example | 3 |
| Other | 5 |

17 of the 40 came with no warning. The two worst: 6.5% for a Sri Lankan loan that really costs about 1,980% a year, and 649% for a Cypriot loan that costs 6%. So the page always shows what it read, and asks you to check it.

**What the money check is worth.** It adds 25 right answers in 221, and it's also where the warnings come from: of the 40 answers it flagged or refused, 23 weren't right.

**17 of 154 published APRs don't follow from the numbers beside them.** In 12 of them the numbers cost more. Over all four rounds it's 59 of 434, and 45 of those cost more. The causes we could see are a fee left out, flat interest shown as the APR, and different ways of counting days.

### The answer key
An AI assistant that hadn't seen the code collected the ads and wrote down each one's cash flows. A second one read the same ads without seeing the first one's answers. They agreed on 215 of 227. The other 12 were settled before any score was run: six were left out, with the reason, in `data/not-scored.jsonl`. Both readers are the same kind of AI, so agreement isn't proof, and **no person has checked the key yet**. Every ad has its source link in `data/` for anyone who wants to.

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
- **Reader** (`src/mentions.mjs`, `src/roles.mjs`, `src/weights.mjs`): finds the numbers, in styles like `Rs. 12,500/-`, `1.5 lakh`, `€ 5.000,00` and `R17 146,83`, then a softmax classifier over the words around each one says what it is. About 8,700 features, trained only on 16,000 made-up offers. `npm run train` rebuilds the same weights from the same seed.
- **Money check** (`src/read.mjs`): scores up to 400 readings at once. A reading gains when independent facts agree (payments × count = total, price − deposit = amount borrowed, borrowed − fee = money received) and loses when they clash.
- **Rate** (`src/apr.mjs`): finds the rate at which the payments are worth the money you received. UK and EU offers use the effective yearly rate ([FCA rules](https://handbook.fca.org.uk/handbook/CONC/App/1/2.html)). US offers use the rate per period times periods in a year ([Regulation Z, Appendix J](https://www.consumerfinance.gov/rules-policy/regulations/1026/J/)). We use the US way for South Asia, Africa, the Philippines, Canada, Australia and New Zealand too. That's our choice, and the page always shows the other one.
- **Refusing**: when the offer doesn't say if interest is flat or reducing, where a fee goes, or how it's repaid, you get a range and the question to ask. Leases, "KIBOR + 3%" with no payment, and a final payment with no figure are refused.

## Limits and risks
- It only knows what's written. A fee that the offer hides is missing from the answer too.
- 17 wrong answers in 221 came with no warning. Look at the marked numbers before you trust the rate.
- If the total is a little less than the payments add up to, it assumes a smaller last payment, and says so.
- Not covered: credit cards, overdrafts, rates that change later, fees given only as "+ tax" with no rate.
- Payments are assumed evenly spaced. Real due dates move very high rates a lot.
- "Adds up" means the offer agrees with itself. It says nothing about whether a lender is licensed.
- The ads were read through a web page reader that quotes text, and tables were typed as "heading: value". A few copying slips are possible.
- The test hides percentages to make reading harder. Few people will paste an offer like that.
- This is a learning tool, not financial advice. Check the rate with the lender and read the agreement.

## Files
`data/` every ad with its source link and answer key, the practice offers and the chatbot's answers · `eval/` baselines, scoring and every ad's outcome · `train/` the offer maker and training · `tests/` · `index.html`, `app.js`, `styles.css` the page

To repeat an earlier round: `git checkout 6c727dc && node eval/run.mjs test`, `git checkout a8d50e9 && node eval/run.mjs test2`, `git checkout 3e43687 && node eval/run.mjs test3`.

## Credits
No outside code or libraries. Loan examples belong to the lenders listed in `data/`, quoted for testing. An AI coding assistant (Claude) wrote most of the code, collected the ads and drafted this page, under Ahmed's direction. MIT licence.
