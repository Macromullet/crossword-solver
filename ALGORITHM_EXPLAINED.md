# How the Crossword Solver Finds Words

The solver answers one question: **which dictionary words fit these cells?**

For example, `a.p.e` means five letters, with **a** in the first cell, **p** in the third, and **e** in the fifth. A period stands for an unknown letter. Both `apple` and `ample` fit.

This is a word finder, not a whole-puzzle solver. It does not interpret clues, coordinate crossing answers, or rank candidates by likelihood.

## The idea: index once, intersect on every search

A straightforward search checks each dictionary word against the pattern. That works, but repeats the same letter comparisons whenever you edit a cell.

Instead, this solver prepares an index of **which words have a particular letter in a particular position**. Searching then means keeping only the words shared by the relevant index entries:

```text
five-letter words
    AND words with a in cell 1
    AND words with p in cell 3
    AND words with e in cell 5
    = words matching a.p.e
```

Unknown cells add no restriction. The index represents these sets as bitsets, so one operation can compare 32 candidates at a time.

## Walk through a small dictionary

Suppose the five-letter bucket contains these six words in this order. Each word has a fixed index; that same index identifies it in every mask.

| Word index | Word | `a` in cell 1 | `p` in cell 3 | `e` in cell 5 | Fits all three? |
| --- | --- | --- | --- | --- | --- |
| 0 | apple | 1 | 1 | 1 | Yes |
| 1 | ample | 1 | 1 | 1 | Yes |
| 2 | angle | 1 | 0 | 1 | No |
| 3 | apply | 1 | 1 | 0 | No |
| 4 | horse | 0 | 0 | 1 | No |
| 5 | paper | 0 | 1 | 0 | No |

A **mask** is one column of yes/no answers, stored as bits: 1 means the word meets that restriction; 0 means it does not. Bitwise AND keeps a 1 only where both inputs have a 1.

Below, columns follow word-index order, **not** the usual way of writing a binary integer:

```text
Word index:       0 1 2 3 4 5
a in cell 1:      1 1 1 1 0 0
p in cell 3:      1 1 0 1 0 1
e in cell 5:      1 1 1 0 1 0
                  -----------
AND of all three: 1 1 0 0 0 0
```

The first restriction removes `horse` and `paper`. The second removes `angle`. The third removes `apply`. The remaining set bits identify `apple` and `ample`; the solver reads those words from the bucket.

See [the visualization](algorithm_diagram.md) for the same example as a flowchart.

## What the implementation actually stores

The production path has two preparation steps:

1. **Prepare grid spellings.** `parseDictionary(text, lang)` lowercases entries, applies the selected language's conversions, rejects unsupported spellings and lengths outside 2-15, and deduplicates the results. Length is counted *after* conversion: German `schön` becomes `schoen`, so it belongs in the six-cell bucket. See [grid spelling rules](README.md#grid-spelling).
2. **Build the index.** `FastCrosswordSolver` groups those prepared words by length, then creates a mask for every position-letter pair in each bucket. The constructor expects grid spellings; it does not perform the first step itself.

For a bucket with N words, each mask occupies `ceil(N / 32)` unsigned 32-bit integers in a flat `Uint32Array`. Words 0-31 occupy the first block, words 32-63 the second, and so on. Within a block, bit 0 represents its first word. Unused bits in the last block stay zero.

The masks are laid out by position, then letter, then block. With zero-based position `pos`, alphabet index `symbol`, alphabet size A, and block count B, the array entry is:

```text
mask offset = (pos * A + symbol) * B + block
```

The walkthrough calls the first cell "cell 1"; the code calls that position `0`.

## What happens when you search

For `a.p.e`, `query` selects the five-letter bucket and looks up three mask offsets. For each 32-word block, it starts with the first known letter's mask and ANDs the others into it. If the block becomes zero, it skips the remaining restrictions for that block: no later AND can bring a candidate back.

It then visits only the surviving set bits, turns each bit into a word index, and appends that word to the results. It does not recheck each surviving word's letters. Results retain bucket order; they are not ranked or automatically alphabetized.

These boundary cases distinguish the solver API from the interface:

| Case | Behavior |
| --- | --- |
| No bucket for the pattern length | Returns `[]`. |
| All cells unknown, such as `.....` | The solver returns a copy of the whole bucket. The UI waits for at least one known letter before querying. |
| Uppercase grid letters, such as `A.P.E` | Accepted by `query`; it handles letter case. |
| Accents or expanded letters | Normalize before querying. `query` does not turn `schön` into `schoen`. |
| Unsupported query character | Returns `[]`; invalid UI input is rejected before querying. |
| A different wildcard | Pass it explicitly, for example `query('a_p_e', '_')`. The default is `.`, not `_`. |
| More than 200 matches | The solver returns all matches; the UI reports the total and displays at most 200. |

Here is the worked example using the actual API:

```js
import { FastCrosswordSolver, parseDictionary } from './solver.mjs';

const words = parseDictionary('apple\nample\nangle\napply\nhorse\npaper', 'en');
const solver = new FastCrosswordSolver(words, 'en');

solver.query('a.p.e'); // ['apple', 'ample']
```

## The computer science: constant-time operations, not a constant-time query

The advantage is **reusing letter comparisons**, not avoiding all scanning. Looking up a mask's array offset and ANDing two 32-bit integers are O(1) operations. But a mask is not necessarily one integer: it grows with the number of words. Each constrained query visits the blocks in its selected length bucket.

Let L be the number of cells, K the number of known letters, N the number of words in the selected bucket, B = `ceil(N / 32)`, and M the number of matches. A constrained query takes **O(L + B * K + M)**:

- L to read the pattern and collect restrictions.
- At most B * K mask operations, with early exits for empty blocks.
- M to recover the matching words.

An all-wildcard query copies N words, taking O(L + N). Returning many matches has a cost even when the intersections are cheap.

For a fixed pattern length, K is bounded by L and M cannot exceed N. With 32-bit blocks, this gives **O(N) worst-case query time**, not O(1). Dividing the work by 32 improves a constant factor; Big-O deliberately hides that improvement.

That does not make the improvement unimportant. Two linear algorithms can have very different costs: one repeatedly reads strings and compares individual characters; the other streams packed integers containing answers computed earlier. Here, the useful optimization happens *inside* the same asymptotic complexity class.

With a bucket of at most 32 words, each mask fits in one integer, so the intersection work is O(K). That small-bucket case does not describe what happens as N grows. Likewise, treating the entire shipped dictionary as a fixed constant makes almost any search "O(1)" in a technical but unhelpful sense.

## What is interesting about the design?

This is a **positional inverted index represented by bitmaps**. An inverted index maps a property to the entries that have it; here the property is "letter p at position 2." Bitmap indexes and set intersection are established techniques, not a new algorithm invented by this project.

The interesting part is the fit between the representation and the question:

- **Fixed cells turn matching into set intersection.** There is no need to search for substrings, handle variable-length wildcards, or interpret a general pattern language.
- **Length buckets remove impossible candidates before any letter work.** Every bit in the selected bucket represents a word of the right size.
- **Packing replaces repeated comparisons with word-level parallelism.** A single integer operation filters 32 candidates. This is bit parallelism, not 32 threads.
- **A flat typed array keeps masks compact and contiguous.** It avoids a graph of per-letter/per-word JavaScript objects and makes the block loop simple.
- **The final bitset already identifies the answers.** Set-bit enumeration recovers matches without scanning every word again.

The general lesson is to specialize the data structure to the queries you actually need. Much of the performance comes from deliberately supporting *less* than a general-purpose text search engine.

## Why not regex, a trie, or nested loops?

These alternatives are not bad algorithms. They optimize different workloads, or trade less preparation for more work per query.

| Approach | What it does well | Limitation for this workload |
| --- | --- | --- |
| Nested word/letter loops | Simple, little extra memory, early rejection on a mismatch | Repeats character checks for each candidate on every edit. Even with length buckets, worst-case work is O(N * K) plus pattern handling and results. |
| Regex, such as `/^a.p.e$/` | Expressive and easy to implement; an optimized regex engine can be fast | A regex alone does not index the dictionary. Applied to a length bucket, it still checks strings one by one, with worst-case O(N * L) work for this simple anchored pattern. |
| Trie | Shares prefixes and prunes entire branches when early letters are known | Crossword letters can be known anywhere. A pattern such as `....e` must traverse many branches before reaching its only restriction. Nodes and child links also have storage and traversal costs. |
| Positional posting lists | Store word indices rather than a dense bitmap; can start from a short list of rare candidates | Intersections require list traversal or candidate verification. Broad restrictions can cost more than packed ANDs, but rare restrictions can cost less. |

A fair loop-based baseline should select the same length bucket, prepare the constraints once, and stop checking a word on its first mismatch. Regex should be compiled once per query, not per word. A trie is genuinely attractive for a known prefix such as `ap...`; a reverse trie helps known suffixes. Neither directly indexes arbitrary combinations of middle cells.

The simple anchored regex above has no nested quantifiers or ambiguous repetition. Its drawback here is repeated scanning, **not catastrophic backtracking**. Likewise, the claim is not that every trie must visit every word, but that wildcard-heavy prefixes can defeat its strongest pruning advantage.

The repository's benchmark compares against a straightforward full-dictionary linear reference, including per-word pattern-array creation. That is useful for checking results and illustrating this baseline, but it is **not** a head-to-head comparison with a tuned bucketed scan, regex engine, trie, or posting-list index.

## Why is making it faster difficult?

The current inner loop is already small: read mask blocks, AND them, and enumerate surviving bits. There is little string work left to remove. Larger dictionaries require reading more mask data, so memory traffic and locality become important; which cost dominates requires profiling, not just counting operations.

Two limits matter:

1. **The current dense layout still scans B blocks.** Even a query returning one word visits the selected bucket's blocks. Choosing a more selective mask first can produce earlier zero blocks and save later ANDs, but does not remove that initial scan.
2. **Materializing M results costs at least Omega(M).** When almost every word matches, an API that constructs a fresh array of every result cannot have constant-time lookup, regardless of how clever its index is. The UI's 200-result display cap does not change this implementation: the solver still collects all matches first. Returning a reference to an already-computed array is different from constructing or reading its contents.

There is no general Omega(N) lower bound for *every* crossword index. A posting list for a rare letter-position pair might let a different solver check only a few candidate words. Sparse or compressed bitmaps, nonzero-block summaries, or a hybrid index could skip empty regions and improve selective searches.

Those improvements add costs: extra metadata, branches, index-building work, and more complicated intersections. Larger fixed-width operations or SIMD could improve throughput, but still would not make an arbitrarily large bitmap fit into one constant-time operation.

### Could a pure O(1) lookup exist?

**Yes, with a different contract and enormous preprocessing.** Precompute every pattern's answers, encode the pattern as a base-(A + 1) table index, and return a reference to the stored result array. Direct array access is worst-case O(1) under the usual random-access model, provided the table index fits in a machine word. It does not depend on dictionary size N.

Reading and encoding the input still takes O(L), and copying or consuming M results still takes Omega(M). With a fixed, bounded L, the input work can be treated as constant. With variable L, the full operation is not O(1). This distinction is more precise than claiming that merely *returning* a result-array reference must take Omega(M).

The space problem is severe. For length L and alphabet size A, there are **(A + 1)^L** patterns when each cell is either a letter or a wildcard. Even five English cells give `27^5 = 14,348,907` table slots, before storing any answers. For each word, every subset of its L letters defines a matching pattern, so explicitly storing every pattern's result list also stores N * 2^L word references across those lists.

Caching only patterns people actually search is a practical compromise: repeat queries can reuse stored answers, but a new pattern still needs computation. It is not a constant-time guarantee for arbitrary first-time searches.

So "hard to improve" means that further gains usually need a different representation, more memory, a narrower query workload, or different result semantics. It does not mean this implementation is optimal for every pattern.

## Memory versus performance: is this a good balance?

The index trades preparation time and memory for faster repeated searches. A bucket's masks occupy **4 * A * L * B bytes**, where A is 26 for English, French, and German, or 27 for Spanish (which keeps `ñ` distinct). This excludes the word strings and other bookkeeping; `indexBytes` reports mask storage only.

Ignoring final-block padding, this is approximately **A * L / 8 bytes per word**: 16.25 bytes for a five-cell English entry, or 32.5 bytes for a ten-cell entry. For 100,000 five-cell words, the masks alone occupy 1,625,000 bytes, about 1.55 MiB. Small buckets have proportionally more padding.

There is intentional redundancy here. Each word sets exactly one letter bit at each position, so across the alphabet's masks only about 1/A of the bits are set. Dense masks spend space on zeros in exchange for cheap, predictable intersections. Lists or compressed bitmaps can save that space, but must do more work to navigate their representation.

Index building allocates and zeroes the masks, then visits each letter of each prepared word. For one bucket, that is O(A * L * B + N * L) work. Preparation pays off when users make repeated queries over an unchanged dictionary; for a tiny list or a one-off search, a straightforward scan may be the better choice.

**For this app, dense bitsets are a reasonable balance, not a universal winner.** The alphabet is small, cell counts are bounded, the dictionary is reused, and users commonly supply a few scattered letters. Typed arrays make the storage cost explicit, while broad candidate sets remain cheap to intersect. As one concrete size check, a local run of `node benchmark.js en` indexed 270,652 prepared entries using 7.64 MiB of masks; that is not the browser's total memory usage.

The balance becomes less attractive with huge alphabets, very long entries, much larger dictionaries on memory-constrained devices, or mostly rare, highly selective queries. A hybrid that chooses between dense masks and short posting lists would be worth benchmarking in those workloads, rather than assuming more indexing must be better.

In the browser, a worker normally prepares full dictionary indexes and transfers the mask buffers back to the main thread. Queries run on the main thread. The [benchmark](benchmark.js) checks selected queries against a linear reference and measures reading, normalization, index building, and lookup separately; timings depend on the dictionary, pattern, and machine.
