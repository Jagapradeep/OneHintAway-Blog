Clue: **overlapping ranges to combine**, such as bookings or time slots. Worked example: **LeetCode 56, Merge Intervals** (Medium).

## The walk

Bookings `[[5, 8], [1, 3], [8, 9], [6, 7], [2, 4]]`, sorted by start: `{{fmt(SORTED)}}`.

| next | last block | overlap? | blocks after |
|---|---|---|---|
| [1, 3] | | first | [1, 3] |
| [2, 4] | [1, 3] | 2 ≤ 3, yes | [1, 4] |
| [5, 8] | [1, 4] | 5 > 4, no | [1, 4], [5, 8] |
| [6, 7] | [5, 8] | 6 ≤ 8, yes | [1, 4], [5, 8] (end stays 8) |
| [8, 9] | [5, 8] | 8 ≤ 8, yes | {{fmt(MERGED)}} |

## Pseudocode

{{PSEUDOCODE}}

**The trap:** keep the max. Write `last[1] = end` instead of `max(last[1], end)` and `[6, 7]` inside `[5, 8]` drops the end to 7, so `[8, 9]` no longer joins: `{{fmt(WRONG)}}`.

{{CODE}}

## Complexity

| Version | Time | Space |
|---|---|---|
| Compare every pair | O(n²) | O(n) |
| Sort, then one pass | O(n log n) | O(n) |

## How the complexity is calculated

### Time

Two parts, one after the other, so add them:

- **Sort by start:** a comparison sort takes about n log₂ n compares.
- **Sweep:** one turn per booking after the first, 4 turns for 5 bookings, n − 1 in general. Each turn compares two numbers, then either lengthens the last block or adds one.

For 1,000,000 bookings the sort is about 20 million compares and the sweep 1 million turns. The bigger part decides, so n log n + n becomes **O(n log n)**. If the bookings already arrive sorted, the sweep alone is O(n).

### Space

`merged` holds at most n blocks, when nothing overlaps: **O(n)**. In the example it ends with 3. The sort may also need room of its own, and how much depends on the language's sort.
