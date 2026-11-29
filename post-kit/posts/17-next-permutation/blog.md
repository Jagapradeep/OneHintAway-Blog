**LeetCode 31, Next Permutation** (Medium). Rearrange the array into the next bigger order, in place, with constant extra memory. If it is already the biggest order, wrap to the smallest. Example: `[1, 3, 5, 4, 2]` → `[{{', '.join(map(str, ANSWER))}}]`. Edge case: `[3, 2, 1]` → `[{{', '.join(map(str, EDGE))}}]`.

## The idea

From the right, `5 4 2` falls, so that tail is already its biggest order. The pivot is the first number from the right that is smaller than its neighbour: `3`. Its partner is the first number from the right that is bigger than it: `4`. Swap them (`1 4 5 3 2`), then reverse the tail into its smallest order: `1 4 2 3 5`.

## Pseudocode

{{PSEUDOCODE}}

**The trap:** stopping after the swap. The tail still falls, so it is in its biggest order: `[1, 3, 5, 4, 2]` becomes `[{{', '.join(map(str, WRONG))}}]`, bigger but not the next one.

{{CODE}}

## Complexity

| Version | Time | Extra space |
|---|---|---|
| List every order | O(n · n!) | O(n!) |
| Pivot, swap, reverse | O(n) | O(1) |

## How the complexity is calculated

### Time

Three walks, one after the other, so add them:

| Walk | On 1 3 5 4 2 | At most |
| --- | --- | --- |
| Find the pivot, from the right | 3 compares | n − 1 |
| Find its partner, from the right | 2 looks | n − 1 |
| Reverse the tail | 1 swap | n/2 swaps |

Each walk passes over the array at most once and never restarts, so the total is below 2.5n small steps: **O(n)**. The slowest pivot walk is a falling row such as 5 4 3 2 1: 4 compares, no pivot, then the whole row is reversed with 2 swaps.

Listing every order and taking the next one would mean n! orders.

### Space

Two indexes, `i` and `j`, and swaps inside the array: **O(1)**.
