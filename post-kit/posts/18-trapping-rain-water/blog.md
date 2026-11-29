**LeetCode 42, Trapping Rain Water** (Hard). Worked example: `height = [3, 0, 1, 4, 0, 2]` → `{{WATER}}`. Water above each bar: {{sp(LEVELS)}}.

## The idea

Water above a bar = the lower of the tallest walls on its two sides, minus the bar. Two walkers start at the ends. Whichever side is lower gets settled: the other side holds a bar at least as tall, so the lower side's own tallest wall is the limit.

## Pseudocode

{{PSEUDOCODE}}

**The trap:** settling the taller side. The rule only works for the lower side. Swap the test and the example returns {{WRONG}} instead of {{WATER}}.

{{CODE}}

## Complexity

| Version | Time | Extra space |
|---|---|---|
| Scan both sides per bar | O(n²) | O(1) |
| Two arrays of tallest walls | O(n) | O(n) |
| Two walkers | O(n) | O(1) |

## How the complexity is calculated

### Time

`left` and `right` start n − 1 places apart, 5 in the example. Every turn settles one bar and moves one walker one place inward, so the loop runs exactly n − 1 turns, whatever the heights are.

Each turn does one compare, one `max`, and one update of `water`: fixed work. n − 1 turns of it is **O(n)**.

The direct way scans left and right for the tallest walls around each bar. That is about n looks for each of n bars, 6 × 6 = 36 here: **O(n²)**.

### Space

`left`, `right`, `leftMax`, `rightMax`, `water` and `bar` are six numbers, and no extra array: **O(1)**. The version that stores the tallest wall to the left and right of every bar needs two arrays, O(n).
