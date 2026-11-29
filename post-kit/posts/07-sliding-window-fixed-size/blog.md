Clues: **numbers next to each other** (a subarray or substring) and **a fixed length k**. Worked example: **the biggest sum of k numbers in a row**, the GeeksforGeeks problem "Max Sum Subarray of size K".

## The walk

`nums = [2, 1, 5, 1, 3, 2]`, `k = 3` returns `{{BEST}}`.

| window | in | out | sum |
|---|---|---|---|
| [2, 1, 5] | first window | | 8 |
| [1, 5, 1] | 1 | 2 | 7 |
| [5, 1, 3] | 3 | 1 | **9** |
| [1, 3, 2] | 2 | 5 | 6 |

**Who leaves?** When `nums[i]` joins, `nums[i - k]` leaves. At `i = 3`, index `3 - 3 = 0` drops out, so the window stays exactly `k` long.

## Pseudocode

{{PSEUDOCODE}}

**The trap:** subtract `nums[i - k + 1]` by mistake and at `i = 3` you remove the 1 that is still inside the window. The sums come out 8, 8, 6, 7 and you return 8 instead of 9.

{{CODE}}

## Complexity

| Version | Time | Extra space |
|---|---|---|
| Re-add every window | O(n·k) | O(1) |
| Sliding window | O(n) | O(1) |

## How the complexity is calculated

### Time

The first loop adds the first k numbers, 3 here. The second loop has one turn for each remaining number, n − k = 3, and each turn does one addition, one subtraction and one `max`. So every number joins once, and leaves at most once:

| Part | Turns | Here |
| --- | --- | --- |
| Build the first window | k | 3 |
| Slide it | n − k | 3 |
| Together | n | 6 |

The k cancels out: k + (n − k) = n turns of fixed work, **O(n)**, however wide the window is.

Adding every window up again costs k additions for each of the n − k + 1 windows, 4 × 3 = 12 here: **O(n · k)**. With n = 100,000 and k = 50,000 that is about 2.5 billion additions against 100,000 turns.

### Space

`total` and `best` are the only things kept. The window is never copied; it is just the range between two indexes. **O(1)**.
