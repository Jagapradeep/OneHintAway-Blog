Clue: **numbers from 0 to n** (or 1 to n) in an array of about n seats. Worked example: **LeetCode 268, Missing Number** (Easy).

## The walk

`[3, 0, 4, 1, 5]` becomes `[{{', '.join(map(str, AFTER))}}]` after {{SWAPS}} swaps and {{SKIPS}} skip. Seat 2 holds 5, not 2, so the answer is **{{ANSWER}}**.

## Pseudocode

{{PSEUDOCODE}}

**The trap:** the number 5 has no seat. Check `seat < n` first. Without it, the code looks up `nums[5]` and crashes.

{{CODE}}

## Complexity

| Version | Time | Extra space |
|---|---|---|
| Sort, then scan | O(n log n) | O(1) |
| Cyclic sort | O(n) | O(1) |

## How the complexity is calculated

### Time

The `while` loop looks as if it could run for ever, so count its two kinds of turn apart:

- **A turn that moves `i`:** `i` goes from 0 to n and never back, so exactly n of them.
- **A turn that swaps:** each swap puts one number in its own seat for good, and a number that is home is never moved again. So at most n swaps.

That is at most 2n turns. The example takes 8: 5 moves and 3 swaps. The scan afterwards looks at no more than n seats (3 here, it stops at seat 2). 2n + n = 3n small steps, so **O(n)**, even though one seat may be swapped several times in a row.

### Space

The numbers are swapped inside `nums`, and only `i`, `seat` and `n` are kept: **O(1)**. The price is that the input array is reordered.
