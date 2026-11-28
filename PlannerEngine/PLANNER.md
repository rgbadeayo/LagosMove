# Route Planner Engine

Finds the cheapest, fastest or fewest-changes trip between two stops across BRT, rail, ferry and danfo.
All fares and times are **estimates**; every result carries `estimate: true` and `lastUpdated`.

## Usage

```js
const { createPlanner } = require("./planner");
const planner = createPlanner({ stops, segments, lastUpdated: "2026-11-28", transferMinutes: 0 });

planner.plan("Ikeja", "Ikorodu", "fastest");   // "cheapest" (default) | "fastest" | "fewest_changes"
planner.suggestStops("ik");                    // auto-complete for the From/To boxes
planner.resolveStop("ikeja under bridge");     // -> "Ikeja" (or null)
```

`createPlanner` validates the data and builds the graph once; call `plan()` as often as needed.

## Input

**stops** - `{ name, aliases?: string[], lat?, lng? }`. Names and aliases are matched ignoring case,
punctuation and extra spaces, so "Ikeja Under Bridge" and " ikeja under-bridge " are the same stop.
An alias may not belong to two different stops.

**segments** - one hop between two stops:

| field | meaning |
|---|---|
| from, to | stop names (or aliases); must exist in `stops` |
| mode | danfo, BRT, rail, ferry, walk ... |
| routeId | the line/service; changing it between vehicle legs is one **change** |
| fare, minutes | cost (naira) and time of this segment, >= 0 |
| twoWay | optional, default `true` (reverse direction added automatically); `false` for one-way |

`walk` segments are transfer links between nearby stops. They are never counted as a change
and do not reset the "last route used".

## Output

```js
{ legs: [{ from, to, mode, routeId, stops: [{name, lat, lng}], fare, minutes }],
  totalFare, totalMinutes, changes, estimate: true, lastUpdated }
```

Consecutive segments on the same route are merged into one leg (a ten-stop BRT ride = one leg).
Returns `null` if no route exists. Throws for unknown stops, unknown priority or invalid data.
`from === to` returns an empty trip.

## Algorithm

1. **Graph:** stops are nodes, segments are edges (reverse edges added for two-way segments).
2. **Dijkstra's algorithm** with a binary min-heap. The search state is *(stop, last vehicle route)*,
   because whether a hop is a change depends on the route you are currently on.
3. **Cost = (main goal, tie-break)**, packed into one number:

| priority | main goal | tie-break |
|---|---|---|
| cheapest | fare | minutes |
| fastest | minutes | fare |
| fewest_changes | number of changes | minutes |

4. **Transfer time:** with `transferMinutes = n`, each change adds `n` minutes to the leg cost and
   to `totalMinutes`. Default 0.
5. When the destination is first taken from the heap, the path is rebuilt from the `prev` records,
   merged into legs, and totalled.

All costs are non-negative, so Dijkstra's correctness holds.

## Known limitations
- Fares are added per segment. If a mode charges per ride (flat BRT fare), the data must be
  shaped to fit, or fares moved to route level.
- Walking is only modelled where a `walk` segment exists in the data.
- No timetables: waiting time is a single flat `transferMinutes`.
