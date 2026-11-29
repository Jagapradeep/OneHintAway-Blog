Need a linked list's middle, or to know whether it loops, without extra memory? Send two pointers at different speeds. Worked examples: the list **1 to 6** with 6 linking back to 3 (LeetCode 141), and the same list without the loop (LeetCode 876).

## The idea

Two friends run, one twice as fast as the other. On a straight road the fast one simply reaches the end first. On a round track, the fast one comes up behind the slow one and catches them.

In a list, `slow` moves one node per round and `fast` moves two:

- **No loop:** `fast` reaches the end. It has gone twice as far as `slow`, so `slow` is in the middle. With an even number of nodes there are two middles, and this finds the second, as LeetCode 876 asks.
- **A loop:** `fast` never reaches the end. Once both are inside the loop, `fast` gains one node per round, so it can't jump over `slow`: they land on the same node within one lap.

The check compares nodes, not values: two different nodes can hold the same value.

## The walk

1 → 2 → 3 → 4 → 5 → 6, with 6 linking back to 3:

| Round | slow | fast | |
| --- | --- | --- | --- |
| start | 1 | 1 | |
| 1 | 2 | 3 | |
| 2 | 3 | 5 | |
| 3 | 4 | 3 | fast runs 6 → 3, back into the loop |
| 4 | 5 | 5 | they meet: a loop |

They meet on node **{{MEET}}** after {{ROUNDS}} rounds.

Quick check: on the same nodes with no loop, `fast` runs out when `slow` is on node **{{MIDDLE}}**, the middle.

## Pseudocode

`middleNode` stops when `fast` runs out; `hasCycle` stops early if the two meet.

{{PSEUDOCODE}}

**The trap:** check only `fast.next != none` in the loop condition. On an even-length list with no loop, such as 1 to 6, `fast` jumps from 5 to none, and the next check reads `next` of none: the program crashes ({{wrong_has_cycle(build(LIST)[0])}} in our test) instead of returning {{tf(has_cycle(build(LIST)[0]))}}. Check `fast != none` first.

{{CODE}}

LeetCode provides the `ListNode` class; the C++ block shows its definition so the code compiles on its own.

## Complexity

| | Cost | Why |
| --- | --- | --- |
| Time | O(n) | Fast reaches the end, or meets slow within one lap of the loop |
| Extra space | O(1) | Two pointers |
| Set of seen nodes | O(n) space | The simpler way it replaces |

## How the complexity is calculated

### Time

Count the rounds; each one is three moves and at most three checks.

- **No loop:** `fast` passes two nodes per round, so it runs out after about n/2 rounds. With 1 to 6 that is 3 rounds, and `slow` is on the middle. Half of n is **O(n)**.
- **A loop:** `slow` reaches the loop after at most n rounds. From then on both are inside it, and the gap from `fast` forward to `slow` shrinks by exactly 1 each round, because `fast` takes 2 steps while `slow` takes 1. So it can't jump over: it meets `slow` before `slow` has gone once round. On the example, 4 rounds in all.

Both parts together are at most n rounds: **O(n)**.

### Space

Two pointers: **O(1)**. The simpler way keeps every node it has seen in a hash set and stops at the first repeat. It takes the same O(n) time, but **O(n)** space for the set.
