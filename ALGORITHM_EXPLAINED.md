# How the Crossword Solver Works: A Simple Explanation

## The Problem

When solving a crossword puzzle, we often have a pattern like "a_p_e" (where _ represents unknown letters) and need to find all matching words like "apple". The traditional way to do this would be to check every word in our dictionary one by one - which gets slow when you have thousands of words!

## The Library Card Analogy

Imagine a giant library with thousands of books (our dictionary words). The traditional approach is like walking through each aisle, picking up every book, and checking if it matches what we need - very time-consuming!

Our algorithm instead works more like this:

### Step 1: The Preparation (Pre-processing)

Imagine you have a special set of library cards:
- One card for "words with 'a' in position 1"
- One card for "words with 'p' in position 2"
- One card for "words with 'p' in position 3"
- And so on for every letter at every position...

On each card, we punch tiny holes representing each word in our dictionary. If a word has that specific letter at that specific position, it gets a hole punched in its corresponding spot.

### Step 2: The Magic of Light (Query Processing)

Now, when you need to find words matching "a_p_e":

1. You take the card for "words with 'a' in position 1"
2. Stack it with the card for "words with 'p' in position 3"
3. Stack it with the card for "words with 'e' in position 5"
4. Shine a light through the stack

The light only passes through holes that line up across ALL cards - these are your matching words! Words like "apple" have holes that align perfectly across all your cards, so the light shines through.

## In Computer Terms

What we described above is essentially how our bit-masking works:
- Each "card" is a binary mask (a series of 1s and 0s)
- Each position in the mask corresponds to a specific word
- A "1" means "this word has this letter at this position"
- A "0" means "this word doesn't have this letter at this position"
- When we combine masks using the "AND" operation, it's like stacking the cards

## What makes it fast

The solver converts entries to the selected language's grid spelling and groups them by the resulting length. A card is stored as a sequence of 32-bit integers in a flat typed array, each integer representing up to 32 words. For a known letter, the solver looks up its mask, starts with the first mask, and ANDs the rest. It scans only set bits to recover matching words.

With L cells, K known letters, B blocks of 32 words in the selected length bucket, and M matches, a constrained query takes O(L + B × K + M). Blocks with no possible match can stop intersecting early. With no constraints, the solver simply copies the bucket; the app waits for at least one letter before showing results.

The tradeoff is preprocessing time and memory. Each length bucket uses A × L × B 32-bit mask entries, where A is its alphabet size. Once built, each integer operation can eliminate up to 32 words at once. The production benchmark checks that the result agrees with a linear search.

## Fun Fact

This technique is known as "bit manipulation" and is similar to approaches used in:
- DNA sequence matching
- Database indexing
- Computer chess engines

By understanding the specific nature of our problem (pattern matching with fixed positions), we can create a specialized algorithm that's incredibly efficient at this one task.