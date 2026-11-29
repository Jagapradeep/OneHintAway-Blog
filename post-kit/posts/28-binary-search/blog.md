Sorted array and one value to find? Check the middle and throw away the half that can't hold it. Worked example: find **7** in **1 3 5 7 9 11**.

## The idea

A friend picks a number from 1 to 100 and says "higher" or "lower" after each guess. Guess 50, and half the numbers are gone in one go. Guess the middle of what is left, and half of that goes too. That only works because the numbers are in order.

In the array, `low` and `high` fence the part that can still hold the target. Check the value in the middle:

- equal to the target: done, return the middle index;
- smaller: the target can only be to the right, so `low = middle + 1`;
- bigger: the target can only be to the left, so `high = middle - 1`.

If `low` passes `high`, nothing is left to check and the target isn't there.

## The walk

Find 7 in 1 3 5 7 9 11:

| low | high | middle | nums[middle] | Move |
| --- | --- | --- | --- | --- |
| 0 | 5 | 2 | 5 | 5 is less than 7: low = 3 |
| 3 | 5 | 4 | 9 | 9 is more than 7: high = 3 |
| 3 | 3 | 3 | 7 | found: return {{FOUND}} |

{{CHECKS}} checks. A one-by-one scan needs {{FOUND + 1}} here, and the gap grows fast: 1,000,000 sorted values need at most {{MAX_CHECKS}} checks.

Quick check: searching for 4 checks **{{checks(EXAMPLE, 4)}} middles** (5, 1, 3) before `low` passes `high` and it returns -1.

## Pseudocode

{{PSEUDOCODE}}

**The trap:** loop while `low < high` and the loop stops as soon as one value is left, without checking it. Searching 1 3 5 7 9 11 for 11 returns {{wrong_search(EXAMPLE, 11)}}. With `low <= high` the last value gets its check and the answer is {{binary_search(EXAMPLE, 11)}}.

{{CODE}}

The code computes the middle as `low + (high - low) / 2`. It is the same index as `floor((low + high) / 2)`, but `low + high` can overflow a 32-bit integer on huge arrays, and this form can't.

## Complexity

| | Cost | Why |
| --- | --- | --- |
| Time | O(log n) | Each check halves the range |
| Extra space | O(1) | Three numbers |
| One-by-one scan | O(n) | The slow way it replaces |

## How the complexity is calculated

### Time

Each turn of the loop does a fixed amount of work: work out the middle, at most two compares, one move. So the question is how many turns there are. Every check that doesn't find the target throws away the middle and at least half of what is left:

| Check | Values left before it |
| --- | --- |
| 1 | 6 |
| 2 | 3 |
| 3 | 1 |

In general n shrinks to n/2, n/4, n/8 and so on down to 1. The number of times you can halve n before reaching 1 is log₂ n, so the most checks you ever need is log₂ n rounded down, plus 1:

| n | Most checks |
| --- | --- |
| 6 | 3 |
| 1,000 | 10 |
| 1,000,000 | 20 |
| 1,000,000,000 | 30 |

That is **O(log n)**. The worst case is a target that isn't there, or one that is found on the last check. The best case is a target in the first middle: one check.

### Space

Only `low`, `high` and `middle` are kept, however long the array is: **O(1)**. A recursive version would use O(log n), because each halving is one more call waiting on the call stack.
