# SeatWeave

**Code Olympics Winter Championship 2026 · Precision · D4nniel**

[Open the dispatch desk](https://d4nniel.github.io/seatweave/) · [Read the solver](core.js) · [Inspect the independent oracle](test/oracle.test.js)

Three couples. Two shuttles. Three seats each. Everyone has a ticket, yet no boarding plan exists. Every possible first-shuttle load is even. The only load that would fit is three.

SeatWeave gives the dispatcher a checkable reason for that failure, the smallest seat increase that would resolve it, and a new plan if the extra capacity is actually available. For a feasible manifest it keeps parties together and minimizes the number of people who must change shuttles.

## Run locally

Open `index.html` in a modern browser with JavaScript and BigInt. Everything runs locally. No package installation, build, server, login or key is needed. For automated tests, run this command from the repository root using Node.js 24.

```sh
node --test
```

To inspect **core.js only** with the Node coverage tool, run `node --test --experimental-test-coverage --test-coverage-include=core.js`. The browser UI is outside that coverage measurement.

## Try to break it

| Scenario | What to check |
| --- | --- |
| Vehicle swap | A has nine booked and B has five. Two new travellers arrive together. Moving the pair P03 would leave one vacancy on each shuttle. Instead P02 moves to B, making room for P06. Both loads are eight. |
| Six seats, three pairs | The target is outlined. No filled square reaches it. Six equally optimal assignments become three when you expand A only. Try expanding B instead. You get three different assignments. |
| The 81st traveller | A has 80 seats and B is closed. Adding one seat on A would avoid all moves but exceeds the input limit. Open one seat on B and transfer the solo traveller. |
| Reserved seats | Two locked parties need six seats in A. Free capacity on B cannot help. |
| 80 solo travellers | The optimal count is exactly 107507208733336176461620, the central binomial coefficient for 80. |
| Type `X 1 A` and `x 1 B` on separate lines | The error names line 2. The previous plan disappears. |

### Input contract

Both capacities are decimal strings from 0 through 80. A closed vehicle has capacity zero. Each nonblank line is one booking. Use an anonymous ID, party size, and current vehicle separated by spaces or tabs.

```text
P01 4 A
P02 3 A
P03 2 A
P04 3 B!
P05 2 B
P06 2 -
```

- IDs start with an ASCII letter, followed by up to 11 ASCII letters, digits or hyphens. IDs are unique ignoring case. Use booking codes only.
- Party sizes are integers from 1 through 80. No numeric field accepts a sign, decimal point, exponent or leading zero.
- A or B is a previous assignment, A! or B! locks that assignment, and a hyphen marks a new party. Lowercase letters are accepted.
- Use 1–80 bookings in at most 4,096 UTF-16 code units. Allowed text consists of printable ASCII, tabs, LF, CR or CRLF. Blank lines count for error locations. Browsers normalize textarea line endings to LF.
- No party splitting, partial acceptance, multi-stop routes or third vehicles. The planner checks seat counts only. Vehicle safety, accessibility, travel time and luggage remain separate operational checks.

### Call the same engine from Node

```js
const { plan } = require('./core.js')
const r = plan('3', '3', 'M01 2 -\nM02 2 -\nM03 2 -')
console.log(r.interval, r.loads, r.extra, r.need, r.count, r.path)
// [3,3] [0,2,4,6] 1 [1,0] '6' 'AAB'
```

An invalid manifest throws an Error. A valid but impossible manifest returns a **hypothetical** plan with `extra > 0`. Never use that assignment at current capacity. The print button is disabled for these cases.

## What the answer guarantees

1. Minimize total extra seats required, counting overflow on each vehicle separately. Zero means the plan fits.
2. Among solutions with that minimum, minimize the **people** who change vehicles. Placing a new party costs zero. A lock cannot be broken.
3. Count all assignments tied on both measures. Among them show the alphabetically first path, with one A or B per booking in input order. Moving a party to different seats on the same vehicle creates no new assignment.

For the three-pair case, A can take one pair or two with a one-seat expansion on the other or corresponding side. There are three ways to choose a single pair and three ways to choose two. The displayed example is AAB. The six ways span both repair directions.

### What if one shuttle is already at the limit?

The preview gives the mathematical minimum even if it requires a vehicle larger than 80. For an impossible manifest, `repairs` separately lists **every minimum expansion within the 80-seat limit**. Each option gives revised capacities, its own fewest transfers, exact count and first path. Options are ordered by transfers and then path. The list is empty when the original plan fits or no legal expansion exists.

For example, put two parties of 41 and 40 people on A with capacities 80 and 0. One more seat on A would suffice in theory. In practice, the smallest expansion opens 40 seats on B. Trying it recalculates the plan and moves the smaller party.

For each reachable load that respects the ceiling, raise only the capacities that fall short. Keep all pairs with the lowest total increase. Any plan fitting one such pair must use every added seat, or a smaller expansion would work. Since at least one side gained seats, this fixes its load and thus the other load. Each pair therefore inherits the path, count and move cost of exactly one state.

### Why one load is enough

After processing a prefix with P passengers, placing x people on A forces P−x on B. All prefixes with the same x admit exactly the same suffix choices. Taking a costlier prefix cannot improve a final answer. For each x, the solver therefore stores just the least move cost, the number of prefixes attaining it and the alphabetically first such prefix.

Start with one empty assignment at zero. Extend by every permitted vehicle for the next party. Every resulting path has exactly one predecessor and final choice, so tied counts add without duplication. The cheapest prefix remains cheapest by induction. The last pass compares each reachable load's overflow and move cost. Keeping overflowing states until this pass is what lets the same solver return a minimum repair.

With total N and capacities A and B, an assignment fits precisely when the reachable loads intersect the integer interval from max(0, N−B) through min(A, N). The dark squares show those loads, the outline marks that interval and the star identifies the chosen example. Above 80 passengers the full text list replaces the diagram.

For g groups and N passengers the algorithm visits at most O(gN) transitions and keeps two layers of O(N) states. Each path and exact counter requires O(g) symbols or bits. Allowing for string comparisons, copying and big-integer additions gives a conservative O(g²N + N log N) time bound and O(gN) storage, including the sorted load list. Limits keep g at most 80 and N at most 6,400.

## How to falsify the result

- [Contract tests](test/core.test.js) specify examples before implementation.
- [Exhaustive comparisons](test/oracle.test.js) enumerate complete A/B paths independently of the planner. They check all 27,750 combinations of one to three parties of size one or two, five marks per party and two capacities from zero to four. Then they check 500 reproducible cases with four to ten parties. They compare the chosen path, seat loads, shortages, transfer cost, tie count and reachable loads. Each reachable load is also checked against the capacity interval.
- The independent reference also tries the possible splits of the minimum bounded increase and rechecks complete assignments against the new capacities. This catches omitted alternatives and counts accidentally carried over from other splits.
- [Boundary tests](test/edges.test.js) cover malformed and ambiguous values, Unicode lookalikes, repeated IDs, whitespace, capacity zero, locks, the length and party caps, dense reachable loads and counts beyond ordinary integer precision. One test verifies all 81 minimum expansions for 80 unassigned solo travellers starting from two closed shuttles.
- Manual browser checks include changing an impossible plan to a feasible one, invalidating an existing result, reset, keyboard activation and narrow layouts. Automated tests cover the solver. They do not establish usability with every browser or assistive technology.

## AI disclosure

OpenAI Codex was used extensively. It developed the idea, wrote the solver, tests, interface and documentation, and ran the checks. The independent oracle uses a different algorithm but was written with the same tool. All examples are synthetic. The app itself makes no model calls and sends no booking data to a server.
