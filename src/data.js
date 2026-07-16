// In-memory product catalogue. A real service would back this with a DB;
// kept in-memory here since the assignment's focus is containerization/K8s/CI-CD,
// not persistence.
const products = [
  { id: 1, name: "Flux Capacitor", category: "automotive", price: 999.99 },
  { id: 2, name: "Hoverboard", category: "sports", price: 249.5 },
  { id: 3, name: "Self-Lacing Sneakers", category: "apparel", price: 350.0 },
  { id: 4, name: "Dehydrated Pizza", category: "grocery", price: 12.0 },
  { id: 5, name: "Time Circuit Display", category: "automotive", price: 1499.0 },
  { id: 6, name: "Hoverboard Wax", category: "sports", price: 9.99 },
];

module.exports = products;
