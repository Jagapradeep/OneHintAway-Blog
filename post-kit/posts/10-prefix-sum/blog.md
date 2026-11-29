Clue: **many questions that ask "what is the sum from index left to right?"** on an array that never changes. Worked example: **LeetCode 303, Range Sum Query - Immutable** (Easy).

## The walk

`nums = [3, 1, 4, 1, 5]` gives `prefix = [{{', '.join(map(str, PREFIX))}}]`. Then the sum from index 1 to 3 is `prefix[4] - prefix[1]` = {{Q1}}, and from 2 to 4 it is {{Q2}}.

## Pseudocode

{{PSEUDOCODE}}

**The trap:** forgetting the shift. `prefix[right] - prefix[left]` on the example gives {{WRONG}}, which drops `nums[3]`. Use `prefix[right + 1]`.

{{CODE}}

## Complexity

| Version | Build | Each query | Extra space |
|---|---|---|---|
| Add the numbers up per query | none | O(n) | O(1) |
| Prefix array | O(n) | O(1) | O(n) |

## How the complexity is calculated

### Time

**Build, once:** one addition per number, 5 here, n in general: **O(n)**.

**Each query:** two reads and one subtraction, whether the range covers 2 numbers or 2 million: **O(1)**.

With q queries the total is n + q steps. Adding each range up by hand costs up to n additions per query, n · q in all:

| n = 1,000 | 1 query | 1,000 queries |
| --- | --- | --- |
| Add up each range (worst case) | 1,000 | 1,000,000 |
| Prefix array | 1,001 | 2,000 |

So the build pays for itself from the second long query on: **O(n + q)** against **O(n · q)**.

### Space

The prefix array has n + 1 numbers, 6 for the example (the extra one is the 0 at the front): **O(n)**. A query adds nothing to that.
