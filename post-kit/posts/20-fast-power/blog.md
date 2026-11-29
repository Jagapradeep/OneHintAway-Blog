The clue: a problem asks for x to the power n with a huge n, or says "answer mod 1,000,000,007". Worked example: `power(3, 13, 1000)`, the GeeksforGeeks problem "Modular Exponentiation for Large Numbers".

## The walk

| n | odd? | block mod 1000 | answer mod 1000 |
|---|---|---|---|
| 13 | yes | 3 | 1 × 3 = 3 |
| 6 | no | 9 | 3 (skip) |
| 3 | yes | 81 | 3 × 81 = 243 |
| 1 | yes | 6561 → 561 | 243 × 561 = 136323 → {{ANSWER}} |

3 to the 13 is {{FULL}}; its last 3 digits are {{ANSWER}}.

## Pseudocode

{{PSEUDOCODE}}

**The trap:** start the answer at 1, not 0. Start at 0 and every multiplication stays 0, so `power(3, 13, 1000)` gives {{wrong_power(X, N, M)}} instead of {{ANSWER}}. (`1 mod m` instead of `1` keeps `m = 1` right too.)

{{CODE}}

## Complexity

| Version | Time | Space |
|---|---|---|
| Multiply n times | O(n) | O(1) |
| Fast power | O(log n) | O(1) |

## How the complexity is calculated

### Time

Each round does at most two multiplications, two `mod`s and one halving, so count the rounds. n is halved every time, rounding down, until it is 0:

| n | Rounds |
| --- | --- |
| 13 | 4 |
| 100 | 7 |
| 1,000,000,000 | 30 |

13 → 6 → 3 → 1 → 0 is 4 rounds. In general it is log₂ n rounded down, plus 1, which is the number of binary digits of n: **O(log n)**. An n with many 1s in binary does the extra `answer` multiplication in more rounds, at most doubling the work.

Multiplying one x at a time takes n multiplications, a billion for n = 10⁹: **O(n)**.

The `mod` after every step matters for this count: it keeps the numbers small, so each multiplication really is one step.

### Space

`answer`, `block` and `n` are all that is kept: **O(1)**. A recursive version would have up to log₂ n + 1 calls waiting.
