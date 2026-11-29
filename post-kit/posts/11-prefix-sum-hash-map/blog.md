**LeetCode 560, Subarray Sum Equals K** (Medium). Count the subarrays whose numbers add up to `k`. Numbers can be negative, which is why a sliding window does not work here.

## The walk

`nums = [1, -1, 3, 1, 2]`, `k = 3` → `{{COUNT}}`. Running sums, starting from the empty start: `{{', '.join(map(str, SUMS))}}`.

| sum now | earlier sum it needs | times seen | subarray |
|---|---|---|---|
| 3 | 0 | 2 (the empty start and after −1) | `[1, -1, 3]` and `[3]` |
| 4 | 1 | 1 | `[-1, 3, 1]` |
| 6 | 3 | 1 | `[1, 2]` |

## Pseudocode

{{PSEUDOCODE}}

**The trap:** the missing 0. A subarray that starts at index 0 needs an earlier sum of 0. Without `seen[0] = 1` the example returns {{WRONG}} and misses `[1, -1, 3]`.

{{CODE}}

## Complexity

| Version | Time | Extra space |
|---|---|---|
| Every subarray | O(n²) | O(1) |
| Running sums + map | O(n) | O(n) |

## How the complexity is calculated

### Time

One turn per number, and each turn does the same four things: add to `sum`, look up `sum - k`, add to `count`, and update one map entry. The map steps are O(1) on average, so 5 numbers cost 5 turns and n numbers cost n: **O(n)**. Nothing stops early, so every input of the same length costs the same.

Checking every subarray with a running sum takes 5 + 4 + 3 + 2 + 1 = 15 additions here, n(n + 1)/2 in general: **O(n²)**. For 20,000 numbers (LeetCode's limit) that is about 200 million against 20,000 turns.

### Space

The map keeps one entry per **different** running sum. The example has running sums 0, 1, 0, 3, 4, 6, with 0 twice, so 5 entries. In the worst case all of them differ, which is n + 1 entries counting the empty start: **O(n)**.
