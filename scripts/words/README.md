Source: WordNet 3.1 (Princeton) — `wordnet/` dir. Download: https://wordnet.princeton.edu/download.

`english-words.json` and `english-words-{easy,medium}.json` in `packages/server/topics/` are regenerated from the WordNet drop via `build-wordnet-json.mjs`:

- Candidate pool: 5-letter lowercase lemmas from `index.{noun,verb,adj,adv}`
- Definitions: first gloss from `data.{noun,verb,adj,adv}`, joined on synset offset, cut at first `;`, parentheticals/examples stripped
- Sense selection: WordNet sense order (tagsense-weighted), preferring noun > adj > verb > adv, excluding `noun.person` senses
- Difficulty split: polysemy (total senses across parts of speech) — easy ≥ 3, medium = 2, hard ≤ 1. Hard keeps the `english-words` topic id so the existing leaderboard partition stays populated; easy and medium get new ids.