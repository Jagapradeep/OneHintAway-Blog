Clues: **count the primes below n**, or **find the GCD of two numbers**. Worked example: **LeetCode 204, Count Primes** (Medium).

## The walk

Below 12: cross out 4, 6, 8, 10 for 2, then 9 for 3, then stop because 4 × 4 ≥ 12. Left: {{sp(PRIMES)}}, so **{{COUNT}}**.

`gcd(18, 12)`: 18 mod 12 = 6, then 12 mod 6 = 0, so the GCD is {{gcd(18, 12)}}.

## Pseudocode

{{PSEUDOCODE}}

```
function gcd(a, b):
    while b != 0:
        remainder = a mod b
        a = b
        b = remainder
    return a
```

**The trap:** mark 0 and 1. They start as true; forget the line that sets them to false and `countPrimes(10)` returns {{wrong_count_primes(10)}} instead of {{count_primes(10)}}.

{{CODE}}

## Complexity

| | Time | Space |
|---|---|---|
| Sieve | O(n log log n) | O(n) |
| GCD | O(log min(a, b)) | O(1) |

## How the complexity is calculated

### Time

**`countPrimes`:** count the crossings-out. Each prime p crosses out about n/p numbers, so the total is n/2 + n/3 + n/5 + n/7 + …, and that sum over the primes grows like n · log log n, which is barely more than n. For n = 20 it is 8 crossings for 2 and 4 for 3, so 12. For n = 1,000,000 it is 2,122,046, only about twice n. Setting up and counting the array adds n each. Together: **O(n log log n)**. Primes above √n cross out nothing, because a smaller prime already did it.

**`gcd`:** when a is the larger number, the remainder `a mod b` is always less than half of a (and when it isn't, the first turn only swaps the two). So every two turns the larger number at least halves, and the number of turns is at most about 2 · log₂ of the smaller number: **O(log(min(a, b)))**. `gcd(18, 12)` takes 2 turns. The worst pairs are neighbours in the Fibonacci numbers: 89 and 55 take 9 turns, and even 701,408,733 with the one before it takes only 42.

### Space

- **`countPrimes`:** one true/false value per number below n: **O(n)**.
- **`gcd`:** three numbers: **O(1)**.
