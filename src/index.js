const express = require("express");
const products = require("./data");

const app = express();
const VERSION = "2.0.0";

app.get("/health", (_req, res) => {
  res.status(200).json({ status: "ok", version: VERSION });
});

app.get("/products", (_req, res) => {
  res.status(200).json({ count: products.length, products });
});

// v2.0: search enhanced with category and price-range filters, plus input
// validation. At least one of q/category/minPrice/maxPrice must be given,
// and numeric params must actually be numeric — both return 400 otherwise.
app.get("/products/search", (req, res) => {
  const { q, category, minPrice, maxPrice } = req.query;

  if (!q && !category && minPrice === undefined && maxPrice === undefined) {
    return res.status(400).json({
      error: "Provide at least one of: q, category, minPrice, maxPrice",
    });
  }

  const min = minPrice !== undefined ? Number(minPrice) : undefined;
  const max = maxPrice !== undefined ? Number(maxPrice) : undefined;
  if ((minPrice !== undefined && Number.isNaN(min)) || (maxPrice !== undefined && Number.isNaN(max))) {
    return res.status(400).json({ error: "minPrice and maxPrice must be numeric" });
  }
  if (min !== undefined && max !== undefined && min > max) {
    return res.status(400).json({ error: "minPrice cannot be greater than maxPrice" });
  }

  let results = products;
  if (q) {
    const needle = q.toLowerCase();
    results = results.filter((p) => p.name.toLowerCase().includes(needle));
  }
  if (category) {
    results = results.filter((p) => p.category.toLowerCase() === String(category).toLowerCase());
  }
  if (min !== undefined) results = results.filter((p) => p.price >= min);
  if (max !== undefined) results = results.filter((p) => p.price <= max);

  res.status(200).json({ count: results.length, products: results });
});

app.use((_req, res) => res.status(404).json({ error: "Not found" }));

const PORT = process.env.PORT || 3000;
if (require.main === module) {
  app.listen(PORT, () => console.log(`product-catalogue v${VERSION} listening on :${PORT}`));
}

module.exports = app;
