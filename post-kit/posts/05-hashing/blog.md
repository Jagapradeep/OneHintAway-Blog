A hash map does two jobs. See "how many times does it appear?": **count**. See "have I seen this before?": **remember**. Worked example: **LeetCode 1, Two Sum** (Easy).

## The walk

`nums = [3, 8, 4, 6, 1]`, `target = 10` returns `[{{ANSWER[0]}}, {{ANSWER[1]}}]` (4 + 6).

| i | num | need | seen it? |
|---|-----|------|----------|
| 0 | 3 | 7 | no |
| 1 | 8 | 2 | no |
| 2 | 4 | 6 | no |
| 3 | 6 | 4 | yes, at index 2 |

{{LOOKS}} looks instead of up to {{PAIRS}} pairs.

## Pseudocode

{{PSEUDOCODE}}

**The trap:** store the number before checking and it can pair with itself. For `nums = [3, 2, 4]`, `target = 6`, "store, then check" returns `[0, 0]`. "Check, then store" returns the correct `[1, 2]`.

{{CODE}}

## Complexity

| | Time | Space |
| --- | --- | --- |
| One pass with a map | O(n) | O(n) |
| Every pair | O(n²) | O(1) |

## How the complexity is calculated

### Time

- **`countLetters`:** each letter is looked up once and written once, and a map does each in O(1) on average. For "banana" that is 6 turns, n in general: **O(n)**.
- **`twoSumBrute`:** it tries every pair, 4 + 3 + 2 + 1 = 10 pairs for 5 numbers and n(n − 1)/2 in general: **O(n²)**.
- **`twoSum`:** each number is checked once and stored at most once. The example stops after 4 of its 5 numbers. The worst case finds the pair at the last number, n turns: **O(n)** on average.

"On average" is there because two keys can land on the same shelf of the map. With a good hash that is rare, so one lookup stays one step.

### Space

- **`countLetters`:** one entry per different letter. "banana" has 6 letters but only 3 entries, so it is **O(k)**, and with lowercase English k is never more than 26.
- **`twoSum`:** it stores every number it has passed. When it stops in the example the map holds 3, and in the worst case n − 1: **O(n)**. The brute force stores nothing: O(1). Memory bought the speed.
