Clues: **the array is sorted** and **you need a pair** with some property, such as a target sum. Worked example: **LeetCode 167, Two Sum II - Input Array Is Sorted** (Medium).

## The walk

`numbers = [1, 3, 4, 6, 8, 11]`, `target = 10` returns `[{{ANSWER[0]}}, {{ANSWER[1]}}]` (positions of 4 and 6, counted from 1).

| left | right | sum | move |
|------|-------|-----|------|
| 1 | 11 | 12 | too big: right in |
| 1 | 8 | 9 | too small: left in |
| 3 | 8 | 11 | too big: right in |
| 3 | 6 | 9 | too small: left in |
| 4 | 6 | 10 | found it |

{{CHECKS}} checks instead of {{PAIRS}} pairs.

## Pseudocode

{{PSEUDOCODE}}

**The trap:** two pointers only works on sorted input. On `[1, 4, 6, 3]` with target 10, every sum is too small and nothing is found, even though 4 + 6 = 10. Sort first, or use the hash map from post 05.

{{CODE}}

## Complexity

| Version | Time | Extra space |
|---|---|---|
| Every pair | O(n²) | O(1) |
| Hash map (post 05) | O(n) | O(n) |
| Two pointers | O(n) | O(1) |

## How the complexity is calculated

### Time

At the start `left` and `right` are n − 1 places apart, 5 in the example. Every turn moves exactly one of them one step inward, so the distance drops by 1 each time, and the loop stops when they meet. That allows at most n − 1 turns: the example finds its pair on turn 5, the last one possible.

Each turn does one addition and at most two compares, whatever n is. So the time is n − 1 turns of fixed work: **O(n)**.

The brute force checks every pair: 5 + 4 + 3 + 2 + 1 = 15 here, n(n − 1)/2 in general, **O(n²)**. If the input weren't sorted, sorting it first would cost O(n log n), which would then be the biggest part.

### Space

Only `left`, `right` and `total` are kept, for 6 numbers or 6 million: **O(1)**. That is the gain over the hash map of post 05, which takes the same O(n) time but stores up to n numbers.
