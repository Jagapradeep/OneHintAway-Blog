Clues: **the longest stretch in a row** (a subarray or substring) and **a rule it must follow**, like "the sum is at most 5". Post 07's window never changed size. This one stretches and shrinks, like an inchworm.

## The walk

Daily costs `nums = [2, 1, 3, 1, 4]` with `budget = 5`.

| right | joins | total | shrink | window | length |
|---|---|---|---|---|---|
| 0 | 2 | 2 | | [2] | 1 |
| 1 | 1 | 2 + 1 = 3 | | [2, 1] | 2 |
| 2 | 3 | 3 + 3 = 6, too much | drop 2 → 4 | [1, 3] | 2 |
| 3 | 1 | 4 + 1 = 5 | | [1, 3, 1] | **3** |
| 4 | 4 | 5 + 4 = 9, too much | drop 1, drop 3 → 5 | [1, 4] | 2 |

Longest run: {{BEST}} days.

## Pseudocode

{{PSEUDOCODE}}

**The trap:** measuring too early. Record the length before you shrink and you count a window that breaks the rule: "measure, then shrink" counts `1 + 3 + 1 + 4 = 9` as length 4. "Shrink, then measure" returns 3.

{{CODE}}

## Complexity

| Version | Time | Extra space |
|---|---|---|
| Try every stretch | O(n²) | O(1) |
| Grow and shrink | O(n) | O(1) |

## How the complexity is calculated

### Time

Don't multiply the two loops; count the moves of each pointer instead. `right` moves once per turn of the outer loop, n times. `left` only moves forward and never passes `right`, so the inner loop runs at most n times **over the whole run**, not n times per turn.

On the example `right` moves 5 times and `left` 3 times: 8 moves, and never more than 2 × 5 = 10. Each move does one add or subtract, so 2n moves of fixed work is **O(n)**. One big number at the end can make `left` run a long way in a single turn, but every step it takes then was saved earlier.

Trying every stretch with a running total checks 5 + 4 + 3 + 2 + 1 = 15 stretches here, n(n + 1)/2 in general: **O(n²)**.

### Space

Only `left`, `right`, `total` and `best`. The window is two indexes into the input, not a copy of it: **O(1)**.
