**LeetCode 53, Maximum Subarray** (Medium). Return the largest sum of a non-empty subarray (numbers in a row). Worked example: `nums = [-2, 3, -1, 4, -7, 5]` → `{{BEST}}` (the subarray `3 - 1 + 4`).

## The walk

| index | 0 | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|---|
| nums | -2 | 3 | -1 | 4 | -7 | 5 |
| current | -2 | 3 (fresh) | 2 | 6 | -1 | 5 (fresh) |
| best | -2 | 3 | 3 | 6 | 6 | 6 |

## Pseudocode

{{PSEUDOCODE}}

**The trap:** `best` starts at 0. A subarray needs at least one number. With `nums = [-3, -1, -2]`, starting `best` at 0 returns 0; starting it at `nums[0]` returns -1.

{{CODE}}

## Complexity

| Version | Time | Extra space |
|---|---|---|
| Every subarray | O(n²) | O(1) |
| Kadane | O(n) | O(1) |

## How the complexity is calculated

### Time

Count how often each line runs on the 6 numbers of the example:

| Line | Runs | Here |
| --- | --- | --- |
| The two set-up lines | once each | 2 |
| `if current < 0` | once per number | 6 |
| `current = 0` (start fresh) | only when in debt | 2 |
| `current = current + x` | once per number | 6 |
| `best = max(best, current)` | once per number | 6 |

That is 22 small steps. For n numbers it is at most 2 + 4n: even when every number is negative, the start-fresh line runs at most once per number. Each step takes the same short time however long the array is, so drop the 4 and the 2: the time grows in step with n, **O(n)**.

The brute force restarts a running sum at every index: 6 + 5 + 4 + 3 + 2 + 1 = 21 additions here, n(n + 1)/2 in general, so **O(n²)**.

### Space

Kadane keeps two numbers, `current` and `best`, plus the loop's `x`. A million numbers need no more than six do, so the extra space is **O(1)**. The input array is not counted, because it was already there.

With LeetCode's limits (n ≤ 10⁵, values within ±10⁴) the sum stays within ±10⁹, so a 32-bit `int` is safe.
