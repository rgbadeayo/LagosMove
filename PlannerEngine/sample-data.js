// SAMPLE DATA ONLY - fares, times and coordinates are illustrative, not real.
// Replace with real data (from the database via RouteProvider) later.

const stops = [
  { name: "Ikeja", aliases: ["Ikeja Under Bridge", "Ikeja Bus Stop"], lat: 6.6018, lng: 3.3515 },
  { name: "Ojota", aliases: ["Ojota Park"], lat: 6.5870, lng: 3.3830 },
  { name: "Ojota BRT Station", aliases: [], lat: 6.5872, lng: 3.3835 },
  { name: "Ketu", aliases: [], lat: 6.5990, lng: 3.3880 },
  { name: "Maryland", aliases: ["Maryland Bus Stop"], lat: 6.5700, lng: 3.3640 },
  { name: "Ikorodu Terminal", aliases: ["Ikorodu BRT Terminal", "Ikorodu"], lat: 6.6194, lng: 3.5105 },
];

// Segment fields:
//   from, to   stop names (or aliases)
//   mode       "danfo" | "BRT" | "rail" | "ferry" | "walk" ...
//   routeId    the line/service. Changing routeId between vehicle legs = one change.
//   fare, minutes   cost and time of this segment
//   twoWay     optional, default true. Set false for one-way segments.
// "walk" segments are transfer links: they never count as a change themselves.
const segments = [
  { from: "Ikeja", to: "Ojota", mode: "danfo", routeId: "danfo-ikeja-ojota", fare: 400, minutes: 32 },
  { from: "Ojota", to: "Ojota BRT Station", mode: "walk", routeId: "walk-ojota", fare: 0, minutes: 3 },
  { from: "Ojota BRT Station", to: "Ketu", mode: "BRT", routeId: "brt-ikorodu", fare: 250, minutes: 25 },
  { from: "Ketu", to: "Ikorodu Terminal", mode: "BRT", routeId: "brt-ikorodu", fare: 350, minutes: 30 },
  { from: "Ikeja", to: "Maryland", mode: "danfo", routeId: "danfo-ikeja-maryland", fare: 300, minutes: 20 },
  { from: "Maryland", to: "Ikorodu Terminal", mode: "BRT", routeId: "brt-express", fare: 1000, minutes: 50 },
  { from: "Ikeja", to: "Ikorodu Terminal", mode: "danfo", routeId: "danfo-ikeja-ikorodu", fare: 1500, minutes: 105 },
];

module.exports = { stops, segments, lastUpdated: "2026-11-28" };
