const segments = [
  { from: "Ikeja", to: "Ojota", mode: "danfo", fare: 400, minutes: 35 },
  { from: "Ojota", to: "Ikorodu Terminal", mode: "BRT", fare: 600, minutes: 55 },
  { from: "Ikeja", to: "Maryland", mode: "danfo", fare: 300, minutes: 20 },
  { from: "Maryland", to: "Ikorodu Terminal", mode: "BRT", fare: 1000, minutes: 50 },
  { from: "Ikeja", to: "Ikorodu Terminal", mode: "danfo", fare: 1500, minutes: 105 },
];

function buildGraph(segments) {
  const graph = {};
  for (const s of segments) {
    (graph[s.from] ||= []).push(s);
    graph[s.to] ||= [];
  }
  return graph;
}

function edgeCost(seg, priority, prevMode) {
  if (priority === "cheapest") return seg.fare;
  if (priority === "fastest") return seg.minutes;
  // fewest_changes: big penalty for switching mode, tiny tie-break on time
  const change = prevMode && prevMode !== seg.mode ? 1000 : 0;
  return change + seg.minutes / 1000;
}

function planRoute(segments, from, to, priority = "cheapest") {
  const graph = buildGraph(segments);
  // state = stop + mode we arrived by (needed for counting changes)
  const key = (stop, mode) => `${stop}|${mode ?? ""}`;
  const dist = { [key(from, null)]: 0 };
  const prev = {};
  const queue = [{ stop: from, mode: null, cost: 0 }];
  const done = new Set();

  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);      // simple "priority queue"
    const cur = queue.shift();
    const k = key(cur.stop, cur.mode);
    if (done.has(k)) continue;
    done.add(k);

    if (cur.stop === to) return buildResult(k, prev);

    for (const seg of graph[cur.stop] || []) {
      const nk = key(seg.to, seg.mode);
      const newCost = cur.cost + edgeCost(seg, priority, cur.mode);
      if (newCost < (dist[nk] ?? Infinity)) {
        dist[nk] = newCost;
        prev[nk] = { from: k, seg };
        queue.push({ stop: seg.to, mode: seg.mode, cost: newCost });
      }
    }
  }
  return null; // no route
}

function buildResult(endKey, prev) {
  const legs = [];
  let k = endKey;
  while (prev[k]) { legs.unshift(prev[k].seg); k = prev[k].from; }
  let changes = 0;
  for (let i = 1; i < legs.length; i++) if (legs[i].mode !== legs[i - 1].mode) changes++;
  return {
    legs,
    totalFare: legs.reduce((s, l) => s + l.fare, 0),
    totalMinutes: legs.reduce((s, l) => s + l.minutes, 0),
    changes,
  };
}

export default { planRoute };

if (require.main === module) {
  for (const p of ["cheapest", "fastest", "fewest_changes"]) {
    const r = planRoute(segments, "Ikeja", "Ikorodu Terminal", p);
    console.log(p, r.legs.map(l => `${l.from}->${l.to}(${l.mode})`).join(", "),
      `₦${r.totalFare}`, `${r.totalMinutes}min`, `${r.changes} change(s)`);
  }
  console.log("no route:", planRoute(segments, "Ikorodu Terminal", "Ikeja"));
}