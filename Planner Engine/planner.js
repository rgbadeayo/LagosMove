"use strict";

const PRIORITIES = ["cheapest", "fastest", "fewest_changes"];
// Costs are two-part (main goal, tie-break) packed into one number: main * TIE + tiebreak.
const TIE = 1e9;

/* ---------- small binary min-heap (the priority queue) ---------- */
class MinHeap {
  constructor() { this.a = []; }
  get size() { return this.a.length; }
  push(item) {
    const a = this.a;
    a.push(item);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p].cost <= a[i].cost) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop() {
    const a = this.a;
    const top = a[0];
    const last = a.pop();
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < a.length && a[l].cost < a[m].cost) m = l;
        if (r < a.length && a[r].cost < a[m].cost) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]];
        i = m;
      }
    }
    return top;
  }
}

/* ---------- names: "Ikeja Under Bridge", " ikeja  under-bridge " all match ---------- */
const normalise = (s) =>
  String(s).toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();

function isNonEmptyString(v) { return typeof v === "string" && v.trim() !== ""; }
function isNum(v) { return typeof v === "number" && Number.isFinite(v); }

function buildStopIndex(stops) {
  if (!Array.isArray(stops) || stops.length === 0) throw new Error("stops must be a non-empty array");
  const info = new Map();   // canonical name -> { name, lat, lng }
  const lookup = new Map(); // normalised name/alias -> canonical name
  const addKey = (text, canonical) => {
    const k = normalise(text);
    if (lookup.has(k) && lookup.get(k) !== canonical) {
      throw new Error(`"${text}" is used by two different stops ("${lookup.get(k)}" and "${canonical}")`);
    }
    lookup.set(k, canonical);
  };
  stops.forEach((s, i) => {
    if (!isNonEmptyString(s.name)) throw new Error(`stop ${i}: "name" must be a non-empty string`);
    if ((s.lat === undefined) !== (s.lng === undefined)) throw new Error(`stop "${s.name}": give both lat and lng, or neither`);
    if (s.lat !== undefined && (!isNum(s.lat) || !isNum(s.lng))) throw new Error(`stop "${s.name}": lat/lng must be numbers`);
    if (info.has(s.name)) throw new Error(`duplicate stop name: "${s.name}"`);
    info.set(s.name, { name: s.name, lat: s.lat ?? null, lng: s.lng ?? null });
    addKey(s.name, s.name);
    (s.aliases ?? []).forEach((alias) => addKey(alias, s.name));
  });
  return { info, lookup };
}

function buildGraph(segments, resolve) {
  if (!Array.isArray(segments) || segments.length === 0) throw new Error("segments must be a non-empty array");
  const graph = new Map();
  const add = (seg) => {
    if (!graph.has(seg.from)) graph.set(seg.from, []);
    graph.get(seg.from).push(seg);
  };
  segments.forEach((s, i) => {
    for (const f of ["from", "to", "mode", "routeId"]) {
      if (!isNonEmptyString(s[f])) throw new Error(`segment ${i}: "${f}" must be a non-empty string`);
    }
    for (const f of ["fare", "minutes"]) {
      if (!isNum(s[f]) || s[f] < 0) throw new Error(`segment ${i}: "${f}" must be a number >= 0`);
    }
    const from = resolve(s.from), to = resolve(s.to);
    if (!from) throw new Error(`segment ${i}: unknown stop "${s.from}" (add it to stops)`);
    if (!to) throw new Error(`segment ${i}: unknown stop "${s.to}" (add it to stops)`);
    const base = { mode: s.mode, routeId: s.routeId, fare: s.fare, minutes: s.minutes };
    add({ ...base, from, to });
    if (s.twoWay !== false) add({ ...base, from: to, to: from }); // two-way by default
  });
  return graph;
}

/* ---------- the planner ---------- */
function createPlanner({ stops, segments, lastUpdated = null, transferMinutes = 0 }) {
  if (!isNum(transferMinutes) || transferMinutes < 0) throw new Error("transferMinutes must be a number >= 0");
  const { info, lookup } = buildStopIndex(stops);
  const resolve = (name) => lookup.get(normalise(name)) ?? null;
  const graph = buildGraph(segments, resolve); // built once, reused by every plan() call

  // Does boarding `seg` after riding `lastRoute` count as a change? (walking never does)
  const isChange = (seg, lastRoute) =>
    seg.mode !== "walk" && lastRoute !== null && lastRoute !== seg.routeId;

  function stepCost(seg, lastRoute, priority) {
    const change = isChange(seg, lastRoute);
    const minutes = seg.minutes + (change ? transferMinutes : 0);
    const fare = seg.fare;
    const changes = change ? 1 : 0;
    if (priority === "cheapest") return fare * TIE + minutes;       // cheapest, then quickest
    if (priority === "fastest") return minutes * TIE + fare;        // quickest, then cheapest
    return changes * TIE + minutes;                                 // fewest changes, then quickest
  }

  function mergeLegs(path) {
    const legs = [];
    for (const s of path) {
      const last = legs[legs.length - 1];
      if (last && last.routeId === s.routeId) {
        last.to = s.to;
        last.stops.push(info.get(s.to));
        last.fare += s.fare;
        last.minutes += s.minutes;
      } else {
        legs.push({
          from: s.from, to: s.to, mode: s.mode, routeId: s.routeId,
          stops: [info.get(s.from), info.get(s.to)], fare: s.fare, minutes: s.minutes,
        });
      }
    }
    return legs;
  }

  function buildResult(path) {
    const legs = mergeLegs(path);
    let changes = 0, lastRoute = null;
    for (const leg of legs) {
      if (leg.mode === "walk") continue;
      if (lastRoute !== null && leg.routeId !== lastRoute) changes++;
      lastRoute = leg.routeId;
    }
    return {
      legs,
      totalFare: legs.reduce((n, l) => n + l.fare, 0),
      totalMinutes: legs.reduce((n, l) => n + l.minutes, 0) + changes * transferMinutes,
      changes,
      estimate: true,        // fares/times are estimates: show this in the UI
      lastUpdated,           // show "last updated" in the UI
    };
  }

  function plan(from, to, priority = "cheapest") {
    if (!PRIORITIES.includes(priority)) {
      throw new Error(`Unknown priority "${priority}". Use one of: ${PRIORITIES.join(", ")}`);
    }
    const start = resolve(from), goal = resolve(to);
    if (!start) throw new Error(`Unknown stop: "${from}"`);
    if (!goal) throw new Error(`Unknown stop: "${to}"`);
    if (start === goal) return buildResult([]);

    // State = stop + the last vehicle route used (needed to detect changes).
    const key = (stop, route) => `${stop}|${route ?? ""}`;
    const best = new Map([[key(start, null), 0]]);
    const prev = new Map();
    const done = new Set();
    const heap = new MinHeap();
    heap.push({ stop: start, lastRoute: null, cost: 0 });

    while (heap.size) {
      const cur = heap.pop();
      const k = key(cur.stop, cur.lastRoute);
      if (done.has(k)) continue;
      done.add(k);

      if (cur.stop === goal) {
        const path = [];
        for (let at = k; prev.has(at); at = prev.get(at).from) path.unshift(prev.get(at).seg);
        return buildResult(path);
      }

      for (const seg of graph.get(cur.stop) ?? []) {
        const nextRoute = seg.mode === "walk" ? cur.lastRoute : seg.routeId;
        const nk = key(seg.to, nextRoute);
        const cost = cur.cost + stepCost(seg, cur.lastRoute, priority);
        if (cost < (best.get(nk) ?? Infinity)) {
          best.set(nk, cost);
          prev.set(nk, { from: k, seg });
          heap.push({ stop: seg.to, lastRoute: nextRoute, cost });
        }
      }
    }
    return null; // both stops exist, but no route connects them
  }

  // For the "From"/"To" auto-complete box. Matches names and aliases.
  function suggestStops(query, limit = 5) {
    const q = normalise(query);
    if (!q) return [];
    const found = new Map();
    for (const [text, canonical] of lookup) {
      if (text.startsWith(q) || text.includes(` ${q}`)) {
        if (!found.has(canonical)) found.set(canonical, text.startsWith(q) ? 0 : 1);
        else if (text.startsWith(q)) found.set(canonical, 0);
      }
    }
    return [...found.entries()]
      .sort((x, y) => x[1] - y[1] || x[0].localeCompare(y[0]))
      .slice(0, limit)
      .map(([name]) => info.get(name));
  }

  return { plan, suggestStops, resolveStop: resolve };
}

module.exports = { createPlanner, PRIORITIES };
