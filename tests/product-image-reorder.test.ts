import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { reorderUrls } from "../lib/media/reorder-product-images.ts";

describe("product image reorder", () => {
  it("moves an image to first, last, or middle", () => {
    const urls = ["a.jpg", "b.jpg", "c.jpg", "d.jpg"];
    assert.deepEqual(reorderUrls(urls, 2, 0), ["c.jpg", "a.jpg", "b.jpg", "d.jpg"]);
    assert.deepEqual(reorderUrls(urls, 0, 3), ["b.jpg", "c.jpg", "d.jpg", "a.jpg"]);
    assert.deepEqual(reorderUrls(urls, 1, 2), ["a.jpg", "c.jpg", "b.jpg", "d.jpg"]);
  });

  it("keeps the list unchanged for invalid moves", () => {
    const urls = ["a.jpg", "b.jpg"];
    assert.equal(reorderUrls(urls, 0, 0), urls);
    assert.deepEqual(reorderUrls(urls, -1, 1), urls);
    assert.deepEqual(reorderUrls(urls, 0, 5), urls);
  });

  it("wires long-press drag reorder into the Media product images section", () => {
    const src = readFileSync(
      join(process.cwd(), "components/admin/product-image-upload.tsx"),
      "utf8"
    );
    assert.match(src, /Long-press and drag/);
    assert.match(src, /onPointerDown/);
    assert.match(src, /draggable/);
    assert.match(src, /reorderUrls/);
  });
});
