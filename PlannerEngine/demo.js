const { createPlanner } = require("./planner");
const data = require("./sample-data");

const show = (label, r) => console.log(label.padEnd(34),
  r ? `${r.legs.map(l => `${l.mode}: ${l.stops.map(s => s.name).join(" > ")}`).join(" | ")} | N${r.totalFare}, ${r.totalMinutes} min, ${r.changes} change(s)`
    : "no route");

const planner = createPlanner(data);
for (const p of ["cheapest", "fastest", "fewest_changes"]) show(p, planner.plan("Ikeja", "Ikorodu Terminal", p));

console.log("\n-- aliases and spelling --");
show("'ikeja under bridge' -> 'Ikorodu'", planner.plan("  ikeja UNDER-bridge ", "Ikorodu"));

console.log("\n-- two-way (reverse direction) --");
show("Ikorodu Terminal -> Ikeja", planner.plan("Ikorodu Terminal", "Ikeja", "fastest"));

console.log("\n-- transfer time = 10 min per change --");
const slow = createPlanner({ ...data, transferMinutes: 10 });
show("fastest with 10 min transfers", slow.plan("Ikeja", "Ikorodu Terminal", "fastest"));

console.log("\n-- auto-complete --");
console.log("suggestStops('ik'):", planner.suggestStops("ik").map(s => s.name));

console.log("\n-- result extras for map / UI --");
const r = planner.plan("Ikeja", "Ikorodu Terminal");
console.log("first stop:", r.legs[0].stops[0], "| estimate:", r.estimate, "| lastUpdated:", r.lastUpdated);

console.log("\n-- errors --");
for (const f of [() => planner.plan("Nowhere", "Ikeja"), () => planner.plan("Ikeja", "Ojota", "cheap")]) {
  try { f(); } catch (e) { console.log("error:", e.message); }
}
