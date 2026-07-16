const test = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const app = require("../src/index");

test("GET /health returns ok", async () => {
  const res = await request(app).get("/health");
  assert.equal(res.status, 200);
  assert.equal(res.body.status, "ok");
});

test("GET /products returns the full catalogue", async () => {
  const res = await request(app).get("/products");
  assert.equal(res.status, 200);
  assert.ok(res.body.count > 0);
  assert.ok(Array.isArray(res.body.products));
});

test("GET /products/search?q= filters by keyword, case-insensitively", async () => {
  const res = await request(app).get("/products/search").query({ q: "hover" });
  assert.equal(res.status, 200);
  assert.equal(res.body.count, 2); // "Hoverboard" and "Hoverboard Wax"
});

test("GET /products/search with no params returns 400", async () => {
  const res = await request(app).get("/products/search");
  assert.equal(res.status, 400);
});

test("GET /products/search?category= filters by category", async () => {
  const res = await request(app).get("/products/search").query({ category: "sports" });
  assert.equal(res.status, 200);
  assert.equal(res.body.count, 2);
});

test("GET /products/search?minPrice=&maxPrice= filters by price range", async () => {
  const res = await request(app)
    .get("/products/search")
    .query({ minPrice: 10, maxPrice: 300 });
  assert.equal(res.status, 200);
  assert.ok(res.body.products.every((p) => p.price >= 10 && p.price <= 300));
});

test("GET /products/search?minPrice=abc returns 400", async () => {
  const res = await request(app).get("/products/search").query({ minPrice: "abc" });
  assert.equal(res.status, 400);
});

test("GET /products/search?minPrice=300&maxPrice=10 returns 400", async () => {
  const res = await request(app)
    .get("/products/search")
    .query({ minPrice: 300, maxPrice: 10 });
  assert.equal(res.status, 400);
});
