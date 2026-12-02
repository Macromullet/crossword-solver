# Crossword Solver: From Pattern to Matches

**Build an index once; intersect its masks whenever the pattern changes.** These two diagrams separate the reusable preparation from a single search. For the terminology and implementation details, see [the algorithm walkthrough](ALGORITHM_EXPLAINED.md).

## 1. Prepare the index

```mermaid
flowchart LR
    dictionary["Dictionary entries"] --> spelling["Convert to grid spelling<br/>Filter and deduplicate"]
    spelling --> buckets["Group by converted length"]
    buckets --> masks["Build position-letter masks<br/>One bit per word"]
    masks --> index["Reusable index<br/>Words and masks for each length"]
```

For example, German `schön` becomes `schoen` before grouping, so it goes into the six-cell bucket. Every mask in a bucket uses the same word order. Bit 0 always refers to that bucket's first word.

## 2. Search for `a.p.e`

A period leaves a cell unrestricted. Here is a six-word example; each step adds one known-letter restriction.

```mermaid
flowchart TD
    pattern["Pattern: a.p.e"] --> bucket["Select five-letter bucket<br/>apple, ample, angle, apply, horse, paper"]
    bucket --> first["Start with mask: a in cell 1<br/>apple, ample, angle, apply"]
    first --> second["AND mask: p in cell 3<br/>apple, ample, apply"]
    second --> third["AND mask: e in cell 5<br/>apple, ample"]
    third --> result["Read words at surviving bit indices<br/>Return apple and ample"]
```

The boxes show candidate words to make the filtering visible. The code actually intersects integers **one 32-word block at a time**, rather than constructing a word list after each restriction. An empty block stops early.

### The same search as bits

Each column below represents one word, in bucket order. These are membership columns, not binary integers written most-significant-bit first.

| Mask | apple | ample | angle | apply | horse | paper |
| --- | --- | --- | --- | --- | --- | --- |
| `a` in cell 1 | 1 | 1 | 1 | 1 | 0 | 0 |
| `p` in cell 3 | 1 | 1 | 0 | 1 | 0 | 1 |
| `e` in cell 5 | 1 | 1 | 1 | 0 | 1 | 0 |
| **AND of all three** | **1** | **1** | **0** | **0** | **0** | **0** |

Only `apple` and `ample` have a 1 in every selected mask. Cells 2 and 4 need no masks because their letters are unknown.

If no length bucket exists, the solver returns no matches. If the pattern contains only wildcards, the solver returns the whole bucket without intersecting masks; the UI instead waits for a known letter.
