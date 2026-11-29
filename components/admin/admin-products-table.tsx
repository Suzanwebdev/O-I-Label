"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { AdminProductRow } from "@/lib/data/admin";
import { shouldBypassImageOptimization } from "@/lib/media-quality";
import { resolveSwatchColor } from "@/lib/color-swatch";

const PAGE_SIZE = 12;

type StockFilter = "all" | "in_stock" | "low_stock" | "out_of_stock";
type StatusFilter = "all" | "active" | "draft";
type OccasionTag = "birthday" | "vacation" | "wedding" | "corporate";
const OCCASION_OPTIONS: OccasionTag[] = ["birthday", "vacation", "wedding", "corporate"];

function stockState(total: number): { label: string; className: string } {
  if (total <= 0) return { label: "Out of stock", className: "border-neutral-400 bg-neutral-200 text-black" };
  if (total <= 5) return { label: "Low stock", className: "border-neutral-300 bg-neutral-100 text-black" };
  return { label: "In stock", className: "border-neutral-200 bg-white text-black" };
}

export function AdminProductsTable({ products }: { products: AdminProductRow[] }) {
  const [query, setQuery] = React.useState("");
  const [stockFilter, setStockFilter] = React.useState<StockFilter>("all");
  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>("all");
  const [colorFilter, setColorFilter] = React.useState("all");
  const [sizeFilter, setSizeFilter] = React.useState("all");
  const [page, setPage] = React.useState(1);
  const [pageInput, setPageInput] = React.useState("1");
  const [expandedId, setExpandedId] = React.useState<string | null>(null);
  const [occasionDrafts, setOccasionDrafts] = React.useState<Record<string, OccasionTag[]>>({});
  const [savingId, setSavingId] = React.useState<string | null>(null);
  const [saveError, setSaveError] = React.useState<string | null>(null);

  const getOccasionDraft = React.useCallback(
    (product: AdminProductRow): OccasionTag[] =>
      occasionDrafts[product.id] ?? (product.occasions as OccasionTag[]),
    [occasionDrafts]
  );

  function toggleOccasion(product: AdminProductRow, occasion: OccasionTag) {
    const current = getOccasionDraft(product);
    const next = current.includes(occasion) ? current.filter((o) => o !== occasion) : [...current, occasion];
    setOccasionDrafts((prev) => ({ ...prev, [product.id]: next }));
  }

  async function saveOccasions(product: AdminProductRow) {
    setSaveError(null);
    const occasions = getOccasionDraft(product);
    setSavingId(product.id);
    try {
      const res = await fetch("/api/admin/products", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: product.id, occasions }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setSaveError(json.error ?? "Could not save occasions");
        return;
      }
      setOccasionDrafts((prev) => {
        const copy = { ...prev };
        delete copy[product.id];
        return copy;
      });
    } catch {
      setSaveError("Network error while saving occasions");
    } finally {
      setSavingId(null);
    }
  }

  const colorOptions = React.useMemo(() => {
    return Array.from(
      new Set(products.flatMap((p) => p.variants.map((v) => v.color).filter((color): color is string => Boolean(color))))
    ).sort((a, b) => a.localeCompare(b));
  }, [products]);

  const sizeOptions = React.useMemo(() => {
    return Array.from(
      new Set(products.flatMap((p) => p.variants.map((v) => v.size).filter((size): size is string => Boolean(size))))
    ).sort((a, b) => a.localeCompare(b));
  }, [products]);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((product) => {
      const totalStock = product.variants.reduce((sum, variant) => sum + Number(variant.stock || 0), 0);
      const matchesQuery =
        !q ||
        product.name.toLowerCase().includes(q) ||
        product.slug.toLowerCase().includes(q) ||
        product.category_name.toLowerCase().includes(q) ||
        product.variants.some((v) => v.sku.toLowerCase().includes(q));
      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "active" && product.is_active) ||
        (statusFilter === "draft" && !product.is_active);
      const matchesStock =
        stockFilter === "all" ||
        (stockFilter === "out_of_stock" && totalStock <= 0) ||
        (stockFilter === "low_stock" && totalStock > 0 && totalStock <= 5) ||
        (stockFilter === "in_stock" && totalStock > 5);
      const matchesColor =
        colorFilter === "all" ||
        product.variants.some((variant) => (variant.color ?? "").toLowerCase() === colorFilter.toLowerCase());
      const matchesSize =
        sizeFilter === "all" ||
        product.variants.some((variant) => (variant.size ?? "").toLowerCase() === sizeFilter.toLowerCase());
      return matchesQuery && matchesStatus && matchesStock && matchesColor && matchesSize;
    });
  }, [products, query, statusFilter, stockFilter, colorFilter, sizeFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  React.useEffect(() => {
    setPageInput(String(safePage));
  }, [safePage]);

  function goToPage(raw: string) {
    const parsed = Number.parseInt(raw.trim(), 10);
    if (!Number.isFinite(parsed)) {
      setPageInput(String(safePage));
      return;
    }
    const next = Math.min(totalPages, Math.max(1, parsed));
    setPage(next);
    setPageInput(String(next));
  }

  React.useEffect(() => {
    setPage(1);
  }, [query, stockFilter, statusFilter, colorFilter, sizeFilter]);

  return (
    <div className="space-y-5">
      <p className="rounded-md border border-dashed border-border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
        <span className="font-medium text-foreground">Edit</span> opens the full editor for any product (
        name, slug, photos, variants, badges). <span className="font-medium text-foreground">New product</span> is here:{" "}
        <Link href="/admin/products/new" className="font-medium text-foreground underline underline-offset-2">
          create
        </Link>
        . <span className="font-medium text-foreground">Stock (total)</span> sums every SKU; expand a row for breakdown and quick
        occasion tags.
      </p>
      {saveError ? <p className="text-sm text-red-600">{saveError}</p> : null}
      <div className="grid gap-3 rounded-[var(--radius-lg)] border border-border bg-background p-4 md:grid-cols-5">
        <div className="space-y-1 md:col-span-2">
          <Label htmlFor="search">Search product / slug / SKU</Label>
          <Input
            id="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g. satin-slip or BLK-M-001"
          />
        </div>
        <div className="space-y-1">
          <Label>Stock status</Label>
          <Select value={stockFilter} onValueChange={(v) => setStockFilter(v as StockFilter)}>
            <SelectTrigger>
              <SelectValue placeholder="All stock" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="in_stock">In stock</SelectItem>
              <SelectItem value="low_stock">Low stock</SelectItem>
              <SelectItem value="out_of_stock">Out of stock</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label>Status</Label>
          <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as StatusFilter)}>
            <SelectTrigger>
              <SelectValue placeholder="All status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="draft">Draft</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label>Colour</Label>
          <Select value={colorFilter} onValueChange={setColorFilter}>
            <SelectTrigger>
              <SelectValue placeholder="All colors" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              {colorOptions.map((color) => (
                <SelectItem key={color} value={color}>
                  {color}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {colorOptions.length === 0 ? (
            <p className="text-xs text-muted-foreground">No colours in catalog yet — add variants on New product.</p>
          ) : null}
        </div>
        <div className="space-y-1">
          <Label>Size</Label>
          <Select value={sizeFilter} onValueChange={setSizeFilter}>
            <SelectTrigger>
              <SelectValue placeholder="All sizes" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              {sizeOptions.map((size) => (
                <SelectItem key={size} value={size}>
                  {size}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {sizeOptions.length === 0 ? (
            <p className="text-xs text-muted-foreground">No sizes in catalog yet — add variants on New product.</p>
          ) : null}
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
        <p>
          Showing {paged.length} of {filtered.length} products
        </p>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => {
            setQuery("");
            setStockFilter("all");
            setStatusFilter("all");
            setColorFilter("all");
            setSizeFilter("all");
          }}
        >
          Clear filters
        </Button>
      </div>

      <div className="overflow-x-auto rounded-[var(--radius-lg)] border border-border bg-background">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10" />
              <TableHead>Product</TableHead>
              <TableHead>Variants</TableHead>
              <TableHead>Stock (all SKUs)</TableHead>
              <TableHead>Price range (GHS)</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paged.map((product) => {
              const totalStock = product.variants.reduce((sum, variant) => sum + Number(variant.stock || 0), 0);
              const prices = product.variants.map((variant) => Number(variant.price_ghs || 0));
              const minPrice = prices.length ? Math.min(...prices) : 0;
              const maxPrice = prices.length ? Math.max(...prices) : 0;
              const state = stockState(totalStock);
              const colors = Array.from(
                new Set(product.variants.map((variant) => variant.color).filter((value): value is string => Boolean(value)))
              );
              const sizes = Array.from(
                new Set(product.variants.map((variant) => variant.size).filter((value): value is string => Boolean(value)))
              );

              return (
                <React.Fragment key={product.id}>
                <TableRow>
                  <TableCell className="align-top">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 shrink-0"
                      aria-expanded={expandedId === product.id}
                      aria-label={expandedId === product.id ? "Hide variant list" : "Show variant list"}
                      onClick={() => setExpandedId((id) => (id === product.id ? null : product.id))}
                    >
                      {expandedId === product.id ? "−" : "+"}
                    </Button>
                  </TableCell>
                  <TableCell className="min-w-[220px]">
                    <div className="flex items-start gap-3">
                      <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-md border border-border bg-muted">
                        <Image
                          src={product.image_path || "/file.svg"}
                          alt={product.name}
                          fill
                          className="object-cover"
                          sizes="48px"
                          unoptimized={shouldBypassImageOptimization(product.image_path || "/file.svg")}
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium">{product.name}</p>
                        <p className="truncate text-xs text-muted-foreground">{product.slug}</p>
                        <p className="text-xs text-muted-foreground">{product.category_name}</p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <p className="text-sm">{product.variants.length} variants</p>
                    <p className="text-xs text-muted-foreground">Colors: {colors.join(", ") || "N/A"}</p>
                    <p className="text-xs text-muted-foreground">Sizes: {sizes.join(", ") || "N/A"}</p>
                  </TableCell>
                  <TableCell>
                    <p className="text-lg font-semibold tabular-nums leading-none">{totalStock}</p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">units · {product.variants.length} SKU{product.variants.length === 1 ? "" : "s"}</p>
                    <Badge variant="outline" className={`mt-1.5 ${state.className}`}>
                      {state.label}
                    </Badge>
                  </TableCell>
                  <TableCell className="tabular-nums">
                    {minPrice === maxPrice ? minPrice.toFixed(2) : `${minPrice.toFixed(2)} - ${maxPrice.toFixed(2)}`}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap items-center gap-1">
                      <Badge variant={product.is_active ? "secondary" : "outline"}>
                        {product.is_active ? "Active" : "Draft"}
                      </Badge>
                      {product.badges.slice(0, 2).map((badge) => (
                        <Badge key={badge} variant="outline">
                          {badge}
                        </Badge>
                      ))}
                      {(getOccasionDraft(product).length > 0 ? getOccasionDraft(product) : product.occasions).map((occasion) => (
                        <Badge key={`${product.id}-${occasion}`} variant="outline" className="capitalize">
                          {occasion}
                        </Badge>
                      ))}
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex flex-wrap justify-end gap-2">
                      <Button asChild variant="outline" size="sm">
                        <Link href={`/product/${product.slug}`} target="_blank">
                          View
                        </Link>
                      </Button>
                      <Button asChild size="sm">
                        <Link href={`/admin/products/${product.id}`}>Edit</Link>
                      </Button>
                      <Button asChild variant="outline" size="sm">
                        <Link href={`/admin/inventory?product=${product.id}`}>Inventory</Link>
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
                {expandedId === product.id ? (
                  <TableRow className="bg-muted/30 hover:bg-muted/30">
                    <TableCell colSpan={7} className="p-0">
                      <div className="border-t border-border p-4">
                        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          Variant breakdown
                        </p>
                        <div className="overflow-x-auto rounded-md border border-border bg-background">
                          <div className="space-y-2 border-b border-border p-3">
                            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Occasion tags</p>
                            <div className="flex flex-wrap gap-2">
                              {OCCASION_OPTIONS.map((occasion) => {
                                const selected = getOccasionDraft(product).includes(occasion);
                                return (
                                  <button
                                    key={`${product.id}-occasion-${occasion}`}
                                    type="button"
                                    onClick={() => toggleOccasion(product, occasion)}
                                    className={`rounded-full border px-3 py-1 text-xs capitalize transition-colors ${
                                      selected
                                        ? "border-black bg-neutral-100 text-black"
                                        : "border-border text-muted-foreground hover:border-black/30"
                                    }`}
                                    disabled={savingId === product.id}
                                  >
                                    {occasion}
                                  </button>
                                );
                              })}
                            </div>
                            <div>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => saveOccasions(product)}
                                disabled={savingId === product.id}
                              >
                                {savingId === product.id ? "Saving..." : "Save occasion tags"}
                              </Button>
                            </div>
                          </div>
                          <table className="w-full min-w-[520px] text-sm">
                            <thead>
                              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                                <th className="p-2 font-medium">Colour</th>
                                <th className="p-2 font-medium">Size</th>
                                <th className="p-2 font-medium">SKU</th>
                                <th className="p-2 font-medium text-right">Stock</th>
                                <th className="p-2 font-medium text-right">Price (GHS)</th>
                              </tr>
                            </thead>
                            <tbody>
                              {product.variants.map((v) => (
                                <tr key={v.id} className="border-b border-border/70 last:border-0">
                                  <td className="p-2">
                                    {v.color ? (
                                      <span className="inline-flex items-center gap-2">
                                        <span
                                          className="h-4 w-4 rounded-full border border-black/20"
                                          style={{ backgroundColor: resolveSwatchColor(v.color) }}
                                          aria-hidden
                                        />
                                        {v.color}
                                      </span>
                                    ) : (
                                      "—"
                                    )}
                                  </td>
                                  <td className="p-2">{v.size ?? "—"}</td>
                                  <td className="p-2 font-mono text-xs">{v.sku}</td>
                                  <td className="p-2 text-right tabular-nums">{v.stock}</td>
                                  <td className="p-2 text-right tabular-nums">{Number(v.price_ghs).toFixed(2)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : null}
                </React.Fragment>
              );
            })}
            {paged.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-sm text-muted-foreground">
                  No products match your filters.
                </TableCell>
              </TableRow>
            ) : null}
          </TableBody>
        </Table>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={safePage <= 1}>
          Previous
        </Button>
        <p className="text-xs text-muted-foreground">
          Page {safePage} / {totalPages}
        </p>
        <div className="flex items-center gap-1.5">
          <Label htmlFor="admin-products-page" className="sr-only">
            Go to page
          </Label>
          <Input
            id="admin-products-page"
            type="number"
            min={1}
            max={totalPages}
            inputMode="numeric"
            className="h-8 w-16 text-center text-xs"
            value={pageInput}
            onChange={(e) => setPageInput(e.target.value)}
            onBlur={() => goToPage(pageInput)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                goToPage(pageInput);
              }
            }}
            aria-label={`Go to page (1–${totalPages})`}
          />
          <Button type="button" variant="outline" size="sm" onClick={() => goToPage(pageInput)}>
            Go
          </Button>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          disabled={safePage >= totalPages}
        >
          Next
        </Button>
      </div>
    </div>
  );
}

