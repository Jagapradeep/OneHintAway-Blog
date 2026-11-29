A problem that holds a smaller copy of itself, like `factorial(4) = 4 × factorial(3)`, is a job for recursion. Worked example: **factorial(4) = {{ANSWER}}**, followed call by call.

## The walk

| Call | Waits for | Returns |
| --- | --- | --- |
| factorial(0) | nothing (base case) | 1 |
| factorial(1) | 1 × factorial(0) | 1 × 1 = 1 |
| factorial(2) | 2 × factorial(1) | 2 × 1 = 2 |
| factorial(3) | 3 × factorial(2) | 3 × 2 = 6 |
| factorial(4) | 4 × factorial(3) | 4 × 6 = 24 |

For factorial(4) the stack holds {{HEIGHT}} calls at once.

## Pseudocode

{{PSEUDOCODE}}

**The trap:** a base case the input can skip. With `if n == 1` as the base case, factorial(0) calls factorial(-1), factorial(-2) and so on until the stack runs out of room: {{wrong_factorial(0)}}.

{{CODE}}

## Complexity

| Version | Time | Space |
|---|---|---|
| Recursion | O(n) | O(n) stack |
| A loop | O(n) | O(1) |

## How the complexity is calculated

### Time

Count the calls, then the work inside each one. `factorial(4)` calls 3, 2, 1 and 0: 5 calls, n + 1 in general. Each call does one compare, and every call but the base case does one multiplication, so 4 of those here.

n + 1 calls of fixed work is **O(n)**.

This is the general recipe for a recursion: **number of calls × work per call**. It stays O(n) here because each call makes only one more call. A function that calls itself twice can double the calls on every level.

### Space

A call can't finish before the one it waits for, so at the deepest point all of them are on the call stack at once: 5 for `factorial(4)`, 7 for `factorial(6)`, n + 1 in general. That is **O(n)**, although the code declares no array at all.

A `for` loop multiplying 1 × 2 × … × n does the same multiplications with one running total: **O(1)** space.
