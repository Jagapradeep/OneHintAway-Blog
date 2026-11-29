Clue: **only three kinds of values** to group, in place. Worked example: **LeetCode 75, Sort Colors** (Medium): 0s first, then 1s, then 2s, in one pass. `nums = [1, 0, 2, 2, 1, 0]` → `[{{', '.join(map(str, SORTED))}}]` in {{STEPS}} steps.

## Pseudocode

{{PSEUDOCODE}}

**The trap:** after swapping with `high`, do not move `mid`. The number that came back from `high` has not been checked yet. On `[1, 2, 0]`, moving `mid` there too returns `[{{', '.join(map(str, wrong_sort_colors(TRAP)))}}]`. Keep `mid` where it is and it checks that 0 next.

{{CODE}}

## Complexity

| Version | Time | Extra space |
|---|---|---|
| Count, then rewrite | O(n), two passes | O(1) |
| Three pointers | O(n), one pass | O(1) |

## How the complexity is calculated

### Time

Look at the unchecked part, from `mid` to `high`. It starts with all n values, 6 here. Every turn makes it one smaller: a 0 or a 1 moves `mid` forward, a 2 moves `high` back. So the loop runs **exactly n turns**, 6 on the example, whatever the values are.

Each turn is at most two compares, one swap and two pointer moves. n turns of fixed work is **O(n)**, and there are never more than n swaps (4 here).

A comparison sort would not use the fact that there are only three kinds of value, and takes O(n log n). Counting the 0s, 1s and 2s first is also O(n), but it walks the array twice.

### Space

Three indexes, and swaps inside the array itself: **O(1)**.
