Clue: **find the value that appears more than half the time**, with O(1) extra space. Worked example: **LeetCode 169, Majority Element** (Easy).

## The walk

`nums = [2, 1, 1, 3, 1]`. Answer: `{{ANSWER}}`.

| x | candidate | count |
|---|---|---|
| 2 | 2 (new) | 1 |
| 1 | 2 | 0 (cancel) |
| 1 | 1 (new) | 1 |
| 3 | 1 | 0 (cancel) |
| 1 | 1 (new) | 1 |

## Pseudocode

{{PSEUDOCODE}}

**The trap:** no majority? You still get a candidate. `[1, 2, 3]` returns {{majority_element(NOMAJ)}}, which appears once. When a majority isn't promised, count the candidate again and keep it only if it appears more than `floor(length(nums) / 2)` times.

{{CODE}}

## Complexity

| Version | Time | Extra space |
|---|---|---|
| Hash map count | O(n) | O(n) |
| Moore's voting | O(n) | O(1) |

## How the complexity is calculated

### Time

One turn per number. Each turn checks `count`, compares x with the candidate, and adds or subtracts 1. That is 5 turns on the example and n in general, always, because the loop never stops early: **O(n)**.

If a majority is not promised, a second pass counts the candidate: n more compares. n + n = 2n, and the 2 is dropped: still **O(n)**.

The other ways cost more somewhere: a hash map of counts is O(n) time but O(n) space, and sorting is O(n log n) time.

### Space

`candidate` and `count` are the only two things kept, for 5 numbers or 5 billion: **O(1)**. That is the whole trick: the cancelled pairs are forgotten instead of being stored.
