"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ProductMediaSection } from "@/components/admin/product-media-section";
import type { AdminProductDetail } from "@/lib/data/admin";
import type { OccasionTag, ProductBadge } from "@/lib/types";
import { resolveSwatchColor } from "@/lib/color-swatch";

type CategoryOption = { id: string; name: string; slug: string };

type VariantDraft = {
  id?: string;
  size: string;
  color: string;
  sku: string;
  price: string;
  compareAt: string;
  stock: string;
};

const BADGE_OPTIONS: ProductBadge[] = ["new", "best_seller", "limited", "sale", "selling_fast", "trending"];
const OCCASION_OPTIONS: OccasionTag[] = ["birthday", "vacation", "wedding", "corporate"];

const COMMON_SIZES = ["XS", "S", "M", "L", "XL", "XXL", "3XL", "One size"] as const;
const COMMON_COLORS = ["Black", "White", "Ivory", "Cream", "Navy", "Nude", "Espresso", "Burgundy", "Olive", "Blush"] as const;

function emptyVariant(): VariantDraft {
  return { size: "", color: "", sku: "", price: "", compareAt: "", stock: "0" };
}

function toSlug(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

function parseTokenList(value: string) {
  return Array.from(
    new Set(
      value
        .split(/[\n,]/)
        .map((token) => token.trim())
        .filter(Boolean)
    )
  );
}

/** One PDP bullet per non-empty line; max 8 lines, 280 chars each. */
function loveItPointsFromTextarea(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => s.slice(0, 280))
    .slice(0, 8);
}

function variantIdentity(color: string, size: string) {
  return `${color.trim().toLowerCase()}::${size.trim().toLowerCase()}`;
}

type BulkGeneratorArgs = {
  bulkColorsInput: string;
  bulkSizesInput: string;
  bulkBasePrice: string;
  bulkBaseStock: string;
  bulkCompareAt: string;
  bulkSkuPrefix: string;
  slug: string;
  name: string;
};

/** Build new variant rows from bulk fields; skips combinations that already exist on `existingVariants`. */
function buildBulkVariantRows(
  existingVariants: VariantDraft[],
  args: BulkGeneratorArgs
): { rows: VariantDraft[]; skipped: number } {
  const colors = parseTokenList(args.bulkColorsInput);
  const sizes = parseTokenList(args.bulkSizesInput);
  if (colors.length === 0 || sizes.length === 0) {
    return { rows: [], skipped: 0 };
  }

  const skuBase = toSlug(args.bulkSkuPrefix || args.slug || args.name || "product");
  let skipped = 0;
  const nextRows: VariantDraft[] = [];
  const existingKeys = new Set(existingVariants.map((v) => variantIdentity(v.color, v.size)));

  for (const color of colors) {
    for (const size of sizes) {
      const key = variantIdentity(color, size);
      if (existingKeys.has(key)) {
        skipped += 1;
        continue;
      }
      existingKeys.add(key);
      const colorCode = toSlug(color).replace(/-/g, "").slice(0, 8) || "base";
      const sizeCode = toSlug(size).replace(/-/g, "").slice(0, 8) || "one";
      nextRows.push({
        color,
        size,
        sku: `${skuBase}-${colorCode}-${sizeCode}`,
        price: args.bulkBasePrice.trim(),
        compareAt: args.bulkCompareAt.trim(),
        stock: args.bulkBaseStock.trim() || "0",
      });
    }
  }

  return { rows: nextRows, skipped };
}

function isBlankVariant(v: VariantDraft) {
  return (
    !v.id &&
    v.size.trim() === "" &&
    v.color.trim() === "" &&
    v.sku.trim() === "" &&
    v.price.trim() === "" &&
    v.compareAt.trim() === "" &&
    (v.stock.trim() === "" || v.stock.trim() === "0")
  );
}

function initialVariantsFromDetail(editProduct: AdminProductDetail | undefined): VariantDraft[] | null {
  if (!editProduct) return null;
  if (!editProduct.variants.length) return [emptyVariant()];
  return editProduct.variants.map((v) => ({
    id: v.id,
    size: v.size ?? "",
    color: v.color ?? "",
    sku: v.sku,
    price: v.price_ghs > 0 ? String(v.price_ghs) : "",
    compareAt: v.compare_at_ghs != null && v.compare_at_ghs > 0 ? String(v.compare_at_ghs) : "",
    stock: String(v.stock ?? 0),
  }));
}

function initialBadgeList(editProduct: AdminProductDetail | undefined): ProductBadge[] {
  if (!editProduct) return [];
  return editProduct.badges.filter((b): b is ProductBadge => BADGE_OPTIONS.includes(b as ProductBadge));
}

export function ProductCreateForm({
  categories,
  editProduct,
}: {
  categories: CategoryOption[];
  editProduct?: AdminProductDetail;
}) {
  const router = useRouter();
  const prefillVariants = initialVariantsFromDetail(editProduct);

  const [name, setName] = React.useState(editProduct?.name ?? "");
  const [slug, setSlug] = React.useState(editProduct?.slug ?? "");
  const [description, setDescription] = React.useState(editProduct?.description ?? "");
  const [categoryId, setCategoryId] = React.useState(
    editProduct?.category_id ?? categories[0]?.id ?? ""
  );
  const [extraCategoryIds, setExtraCategoryIds] = React.useState<string[]>(() =>
    editProduct?.extra_category_ids?.length ? [...editProduct.extra_category_ids] : []
  );
  const [seoTitle, setSeoTitle] = React.useState(editProduct?.seo_title ?? "");
  const [seoDescription, setSeoDescription] = React.useState(editProduct?.seo_description ?? "");
  const [isActive, setIsActive] = React.useState(editProduct ? editProduct.is_active : true);
  const [badges, setBadges] = React.useState<ProductBadge[]>(() => initialBadgeList(editProduct));
  const [occasions, setOccasions] = React.useState<OccasionTag[]>(() =>
    editProduct?.occasions?.length ? [...editProduct.occasions] : []
  );
  const [imageUrls, setImageUrls] = React.useState<string[]>(() =>
    editProduct?.image_paths?.length ? [...editProduct.image_paths] : []
  );
  const [videoUrls, setVideoUrls] = React.useState<string[]>(() =>
    editProduct?.video_urls?.length ? [...editProduct.video_urls] : []
  );
  const [loveItPointsText, setLoveItPointsText] = React.useState(
    () => (editProduct?.love_it_points?.length ? editProduct.love_it_points.join("\n") : "")
  );
  const [variants, setVariants] = React.useState<VariantDraft[]>(
    () => prefillVariants ?? [emptyVariant()]
  );
  const [bulkColorsInput, setBulkColorsInput] = React.useState("");
  const [bulkSizesInput, setBulkSizesInput] = React.useState("XS, S, M, L, XL");
  const [bulkBasePrice, setBulkBasePrice] = React.useState("");
  const [bulkBaseStock, setBulkBaseStock] = React.useState("0");
  const [bulkCompareAt, setBulkCompareAt] = React.useState("");
  const [bulkSkuPrefix, setBulkSkuPrefix] = React.useState("");
  const [bulkMessage, setBulkMessage] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const bulkPriceAtFocus = React.useRef(bulkBasePrice);
  const bulkStockAtFocus = React.useRef(bulkBaseStock);
  const bulkCompareAtFocus = React.useRef(bulkCompareAt);

  function updateVariant(idx: number, patch: Partial<VariantDraft>) {
    setVariants((prev) => prev.map((v, i) => (i === idx ? { ...v, ...patch } : v)));
  }

  /** Push a bulk default onto every row already in the table (sale updates, restocks, etc.). */
  function applyBulkFieldToExistingVariants(field: "price" | "compareAt" | "stock", value: string) {
    if (variants.length === 0) return;
    const hasRealRows = variants.some((v) => !isBlankVariant(v)) || variants.length > 1;
    if (!hasRealRows) return;
    setVariants((prev) => prev.map((v) => ({ ...v, [field]: value })));
    const label =
      field === "price" ? "price" : field === "compareAt" ? "compare-at" : "stock";
    setBulkMessage(
      value.trim() === ""
        ? `Cleared ${label} on ${variants.length} existing variant${variants.length === 1 ? "" : "s"}.`
        : `Applied ${label} (${value.trim()}) to ${variants.length} existing variant${variants.length === 1 ? "" : "s"}. You can still edit any row individually.`
    );
  }

  function addVariant() {
    setVariants((prev) => [...prev, emptyVariant()]);
  }

  function removeVariant(idx: number) {
    setVariants((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));
  }

  function toggleBadge(badge: ProductBadge) {
    setBadges((prev) => (prev.includes(badge) ? prev.filter((b) => b !== badge) : [...prev, badge]));
  }

  function toggleOccasion(occasion: OccasionTag) {
    setOccasions((prev) => (prev.includes(occasion) ? prev.filter((o) => o !== occasion) : [...prev, occasion]));
  }

  function setPrimaryCategory(nextId: string) {
    setCategoryId(nextId);
    setExtraCategoryIds((prev) => prev.filter((id) => id !== nextId));
  }

  function toggleExtraCategory(id: string) {
    if (id === categoryId) return;
    setExtraCategoryIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  const bulkGeneratorArgs = React.useMemo<BulkGeneratorArgs>(
    () => ({
      bulkColorsInput,
      bulkSizesInput,
      bulkBasePrice,
      bulkBaseStock,
      bulkCompareAt,
      bulkSkuPrefix,
      slug,
      name,
    }),
    [
      bulkColorsInput,
      bulkSizesInput,
      bulkBasePrice,
      bulkBaseStock,
      bulkCompareAt,
      bulkSkuPrefix,
      slug,
      name,
    ]
  );

  const pendingBulkPreview = React.useMemo(() => {
    const onlyBlankRow = variants.length === 1 && isBlankVariant(variants[0]);
    if (!onlyBlankRow) return null;
    const colors = parseTokenList(bulkColorsInput);
    const sizes = parseTokenList(bulkSizesInput);
    if (colors.length === 0 || sizes.length === 0) return null;
    const n = colors.length * sizes.length;
    const stockEach = Number.isFinite(Number(bulkBaseStock)) ? Number(bulkBaseStock) : 0;
    const priceNum = Number(bulkBasePrice);
    const hasValidPrice = Number.isFinite(priceNum) && priceNum > 0;
    return {
      variantCount: n,
      totalStock: n * stockEach,
      hasValidPrice,
    };
  }, [variants, bulkColorsInput, bulkSizesInput, bulkBaseStock, bulkBasePrice]);

  function generateBulkVariants() {
    setBulkMessage(null);
    const colors = parseTokenList(bulkColorsInput);
    const sizes = parseTokenList(bulkSizesInput);
    if (colors.length === 0 || sizes.length === 0) {
      setBulkMessage("Add at least one colour and one size to generate variants.");
      return;
    }

    const { rows: nextRows, skipped } = buildBulkVariantRows(variants, bulkGeneratorArgs);

    if (nextRows.length === 0) {
      setBulkMessage(skipped > 0 ? "No new rows added — all generated combinations already exist." : "No variants generated.");
      return;
    }

    setVariants((prev) => {
      if (prev.length === 1 && isBlankVariant(prev[0])) return nextRows;
      return [...prev, ...nextRows];
    });
    setBulkMessage(
      skipped > 0
        ? `Added ${nextRows.length} variants, skipped ${skipped} duplicate combination${skipped === 1 ? "" : "s"}.`
        : `Added ${nextRows.length} variants.`
    );
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    let effectiveVariants = variants;
    if (effectiveVariants.length === 1 && isBlankVariant(effectiveVariants[0])) {
      const { rows } = buildBulkVariantRows(effectiveVariants, bulkGeneratorArgs);
      const colors = parseTokenList(bulkColorsInput);
      const sizes = parseTokenList(bulkSizesInput);
      const priceNum = Number(bulkBasePrice.trim());
      if (colors.length > 0 && sizes.length > 0 && rows.length > 0) {
        if (!Number.isFinite(priceNum) || priceNum <= 0) {
          setError(
            "You filled the bulk variant generator but the default price (GHc) is missing or zero. Enter a price, then click **Generate variants** or try Create again."
          );
          return;
        }
        effectiveVariants = rows;
        setVariants(rows);
      }
    }

    const normalizedVariants = effectiveVariants.map((v) => ({
      id: typeof v.id === "string" && v.id.trim() ? v.id.trim() : undefined,
      size: v.size.trim() || null,
      color: v.color.trim() || null,
      sku: v.sku.trim(),
      price: Number(v.price),
      compareAt: v.compareAt.trim() === "" ? null : Number(v.compareAt),
      stock: Number(v.stock),
    }));
    const skuBase = toSlug(slug || name || "product");
    const resolvedVariants = normalizedVariants.map((v, idx) => ({
      ...v,
      sku: v.sku || `${skuBase}-${(v.color ?? "base").toLowerCase()}-${(v.size ?? idx + 1).toString().toLowerCase()}`,
    }));
    const validVariants =
      resolvedVariants.length > 0 &&
      resolvedVariants.every(
        (v) =>
          v.sku &&
          Number.isFinite(v.price) &&
          v.price > 0 &&
          (v.compareAt == null || (Number.isFinite(v.compareAt) && v.compareAt > 0)) &&
          Number.isFinite(v.stock) &&
          v.stock >= 0
      );
    if (!validVariants) {
      setError("Each variant needs SKU, price > 0, and stock >= 0.");
      return;
    }
    const skuSet = new Set(resolvedVariants.map((v) => v.sku.toLowerCase()));
    if (skuSet.size !== resolvedVariants.length) {
      setError("Variant SKUs must be unique within the product.");
      return;
    }

    const variantPayload = resolvedVariants.map((v) => ({
      ...(v.id ? { id: v.id } : {}),
      size: v.size,
      color: v.color,
      sku: v.sku,
      price: v.price,
      compareAt: v.compareAt,
      stock: v.stock,
    }));
    const loveItPoints = loveItPointsFromTextarea(loveItPointsText);

    setBusy(true);
    try {
      const res = await fetch("/api/admin/products", {
        method: editProduct ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          editProduct
            ? {
                productId: editProduct.id,
                name,
                slug,
                description,
                seoTitle,
                seoDescription,
                isActive,
                badges,
                occasions,
                categoryId,
                extraCategoryIds,
                imagePaths: imageUrls,
                videoUrls,
                loveItPoints,
                variants: variantPayload,
              }
            : {
                name,
                slug,
                description,
                seoTitle,
                seoDescription,
                isActive,
                badges,
                occasions,
                categoryId,
                extraCategoryIds,
                imagePaths: imageUrls,
                videoUrls,
                loveItPoints,
                variants: variantPayload,
              }
        ),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error ?? (editProduct ? "Could not save product" : "Could not create product"));
        return;
      }
      router.push("/admin/products");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-8">
      <section
        aria-labelledby="product-basics-heading"
        className="space-y-4 rounded-[var(--radius-lg)] border-2 border-black/10 bg-white p-4 shadow-sm md:p-6"
      >
        <div className="border-l-4 border-black pl-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">Step 1</p>
          <h2 id="product-basics-heading" className="font-serif-display text-xl font-semibold tracking-tight text-black">
            Basics
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">Name, URL slug, category, and the story shoppers read on the product page.</p>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="name">Product name</Label>
            <Input id="name" value={name} onChange={(e) => setName(e.target.value)} required disabled={busy} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="slug">Slug (optional)</Label>
            <Input id="slug" value={slug} onChange={(e) => setSlug(e.target.value)} disabled={busy} placeholder="auto-from-name" />
          </div>
        </div>
        <div className="space-y-2">
          <Label>Primary category</Label>
          <Select value={categoryId} onValueChange={setPrimaryCategory} disabled={busy || categories.length === 0}>
            <SelectTrigger>
              <SelectValue placeholder="Select category" />
            </SelectTrigger>
            <SelectContent>
              {categories.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {categories.length > 1 ? (
          <div className="space-y-2">
            <Label>Also appear in</Label>
            <p className="text-xs text-muted-foreground">
              Optional. Select extra categories so this product shows in more than one shop section.
            </p>
            <div className="flex flex-wrap gap-2">
              {categories
                .filter((c) => c.id !== categoryId)
                .map((c) => {
                  const checked = extraCategoryIds.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      disabled={busy}
                      onClick={() => toggleExtraCategory(c.id)}
                      className={
                        checked
                          ? "rounded-full border border-black bg-black px-3 py-1.5 text-xs font-medium text-white"
                          : "rounded-full border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:border-black/40"
                      }
                    >
                      {c.name}
                    </button>
                  );
                })}
            </div>
          </div>
        ) : null}
        <div className="space-y-2">
          <Label htmlFor="description">Description</Label>
          <Textarea
            id="description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            disabled={busy}
            placeholder="Fabric, fit, care, styling notes — everything a customer should know."
            className="min-h-[120px]"
          />
        </div>
      </section>

      <ProductMediaSection
        imageUrls={imageUrls}
        onImageUrlsChange={setImageUrls}
        videoUrls={videoUrls}
        onVideoUrlsChange={setVideoUrls}
        disabled={busy}
      />

      <div
        id="variants"
        className="space-y-4 rounded-[var(--radius-lg)] border-2 border-black/10 bg-neutral-50/80 p-4 md:p-6"
      >
        <div className="border-l-4 border-black pl-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">Step 3</p>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="font-serif-display text-xl font-semibold tracking-tight text-black">Sizes, colours & variants</h2>
            <p className="text-sm text-muted-foreground">
              Each row is one sellable SKU (e.g. <span className="font-medium text-foreground">Black / M</span>). Add a row per
              size and colour combination. Stock is tracked per variant.
            </p>
          </div>
          <Button type="button" size="sm" variant="default" onClick={addVariant} disabled={busy} className="shrink-0">
            + Add another variant
          </Button>
        </div>
        </div>

        <div className="space-y-3 rounded-[var(--radius-md)] border border-border bg-white p-3 md:p-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h3 className="text-sm font-semibold text-black">Bulk variant generator (optional)</h3>
              <p className="text-xs text-muted-foreground">
                Create many size/colour rows at once. Colours/sizes need{" "}
                <span className="font-medium text-foreground">Generate variants</span>. Default
                price, stock, and compare-at also apply to <span className="font-medium text-foreground">all existing variants</span> when you change them (individual rows stay editable).
              </p>
            </div>
            <Button type="button" size="sm" variant="outline" disabled={busy} onClick={generateBulkVariants}>
              Generate variants
            </Button>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="bulkColors">Colours (comma or new line)</Label>
              <Textarea
                id="bulkColors"
                value={bulkColorsInput}
                onChange={(e) => setBulkColorsInput(e.target.value)}
                disabled={busy}
                className="min-h-[88px]"
                placeholder="Black, White, Olive, Burgundy"
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-[11px]"
                disabled={busy}
                onClick={() => setBulkColorsInput(COMMON_COLORS.join(", "))}
              >
                Use common colour list
              </Button>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bulkSizes">Sizes (comma or new line)</Label>
              <Textarea
                id="bulkSizes"
                value={bulkSizesInput}
                onChange={(e) => setBulkSizesInput(e.target.value)}
                disabled={busy}
                className="min-h-[88px]"
                placeholder="XS, S, M, L, XL"
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-[11px]"
                disabled={busy}
                onClick={() => setBulkSizesInput(COMMON_SIZES.join(", "))}
              >
                Use full size preset
              </Button>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor="bulkBasePrice">Default price (GHc)</Label>
              <Input
                id="bulkBasePrice"
                type="number"
                min="0"
                step="0.01"
                placeholder="Optional"
                value={bulkBasePrice}
                onChange={(e) => setBulkBasePrice(e.target.value)}
                onFocus={() => {
                  bulkPriceAtFocus.current = bulkBasePrice;
                }}
                onBlur={() => {
                  if (bulkBasePrice !== bulkPriceAtFocus.current) {
                    applyBulkFieldToExistingVariants("price", bulkBasePrice);
                  }
                }}
                disabled={busy}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bulkBaseStock">Default stock</Label>
              <Input
                id="bulkBaseStock"
                type="number"
                min="0"
                step="1"
                value={bulkBaseStock}
                onChange={(e) => setBulkBaseStock(e.target.value)}
                onFocus={() => {
                  bulkStockAtFocus.current = bulkBaseStock;
                }}
                onBlur={() => {
                  if (bulkBaseStock !== bulkStockAtFocus.current) {
                    applyBulkFieldToExistingVariants("stock", bulkBaseStock);
                  }
                }}
                disabled={busy}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bulkCompareAt">Default compare-at</Label>
              <Input
                id="bulkCompareAt"
                type="number"
                min="0"
                step="0.01"
                placeholder="Optional"
                value={bulkCompareAt}
                onChange={(e) => setBulkCompareAt(e.target.value)}
                onFocus={() => {
                  bulkCompareAtFocus.current = bulkCompareAt;
                }}
                onBlur={() => {
                  if (bulkCompareAt !== bulkCompareAtFocus.current) {
                    applyBulkFieldToExistingVariants("compareAt", bulkCompareAt);
                  }
                }}
                disabled={busy}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bulkSkuPrefix">SKU prefix (optional)</Label>
              <Input
                id="bulkSkuPrefix"
                value={bulkSkuPrefix}
                onChange={(e) => setBulkSkuPrefix(e.target.value)}
                disabled={busy}
                placeholder="e.g. basic-top"
              />
            </div>
          </div>
          {bulkMessage ? <p className="text-xs text-muted-foreground">{bulkMessage}</p> : null}
        </div>

        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[860px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <th className="pb-2 pr-2">#</th>
                <th className="pb-2 pr-2">Size</th>
                <th className="pb-2 pr-2">Colour</th>
                <th className="pb-2 pr-2">SKU</th>
                <th className="pb-2 pr-2">Price (GHc)</th>
                <th className="pb-2 pr-2">Compare-at</th>
                <th className="pb-2 pr-2">Stock</th>
                <th className="pb-2 w-10" />
              </tr>
            </thead>
            <tbody className="align-top">
              {variants.map((variant, idx) => {
                const sizeSelectValue = COMMON_SIZES.includes(variant.size as (typeof COMMON_SIZES)[number])
                  ? variant.size
                  : "custom";
                const colorSelectValue = COMMON_COLORS.includes(variant.color as (typeof COMMON_COLORS)[number])
                  ? variant.color
                  : "custom";
                return (
                  <tr key={`v-${idx}`} className="border-b border-border/80">
                    <td className="py-2 pr-2 text-muted-foreground">{idx + 1}</td>
                    <td className="py-2 pr-2">
                      <div className="space-y-1.5">
                        <Select
                          value={sizeSelectValue}
                          onValueChange={(v) => updateVariant(idx, { size: v === "custom" ? "" : v })}
                          disabled={busy}
                        >
                          <SelectTrigger className="h-9">
                            <SelectValue placeholder="Quick size" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="custom">Custom size (type below)</SelectItem>
                            {COMMON_SIZES.map((s) => (
                              <SelectItem key={s} value={s}>
                                {s}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Input
                          placeholder="e.g. M, 38, Free size"
                          value={variant.size}
                          onChange={(e) => updateVariant(idx, { size: e.target.value })}
                          disabled={busy}
                          className="h-9"
                        />
                      </div>
                    </td>
                    <td className="py-2 pr-2">
                      <div className="space-y-1.5">
                        <Select
                          value={colorSelectValue}
                          onValueChange={(v) => updateVariant(idx, { color: v === "custom" ? "" : v })}
                          disabled={busy}
                        >
                          <SelectTrigger className="h-9">
                            <SelectValue placeholder="Quick colour" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="custom">Custom colour (type below)</SelectItem>
                            {COMMON_COLORS.map((c) => (
                              <SelectItem key={c} value={c}>
                                {c}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Input
                          placeholder="e.g. Wine, Sand"
                          value={variant.color}
                          onChange={(e) => updateVariant(idx, { color: e.target.value })}
                          disabled={busy}
                          className="h-9"
                        />
                        {variant.color.trim() ? (
                          <div className="inline-flex items-center gap-2 text-xs text-muted-foreground">
                            <span
                              className="h-4 w-4 rounded-full border border-black/20"
                              style={{ backgroundColor: resolveSwatchColor(variant.color) }}
                              aria-hidden
                            />
                            Preview
                          </div>
                        ) : null}
                      </div>
                    </td>
                    <td className="py-2 pr-2">
                      <Input
                        placeholder="Auto if blank"
                        value={variant.sku}
                        onChange={(e) => updateVariant(idx, { sku: e.target.value })}
                        disabled={busy}
                        className="h-9 font-mono text-xs"
                      />
                    </td>
                    <td className="py-2 pr-2">
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder="0.00"
                        value={variant.price}
                        onChange={(e) => updateVariant(idx, { price: e.target.value })}
                        disabled={busy}
                        required
                        className="h-9"
                      />
                    </td>
                    <td className="py-2 pr-2">
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder="—"
                        value={variant.compareAt}
                        onChange={(e) => updateVariant(idx, { compareAt: e.target.value })}
                        disabled={busy}
                        className="h-9"
                      />
                    </td>
                    <td className="py-2 pr-2">
                      <Input
                        type="number"
                        min="0"
                        step="1"
                        placeholder="0"
                        value={variant.stock}
                        onChange={(e) => updateVariant(idx, { stock: e.target.value })}
                        disabled={busy}
                        required
                        className="h-9"
                      />
                    </td>
                    <td className="py-2">
                      <Button
                        type="button"
                        size="icon"
                        variant="outline"
                        className="h-9 w-9"
                        onClick={() => removeVariant(idx)}
                        disabled={busy || variants.length === 1}
                        aria-label="Remove variant"
                      >
                        ×
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="space-y-4 md:hidden">
          {variants.map((variant, idx) => {
            const sizeSelectValue = COMMON_SIZES.includes(variant.size as (typeof COMMON_SIZES)[number])
              ? variant.size
              : "custom";
            const colorSelectValue = COMMON_COLORS.includes(variant.color as (typeof COMMON_COLORS)[number])
              ? variant.color
              : "custom";
            return (
              <div key={`vm-${idx}`} className="space-y-3 rounded-md border border-border bg-background p-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold">Variant {idx + 1}</span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => removeVariant(idx)}
                    disabled={busy || variants.length === 1}
                  >
                    Remove
                  </Button>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Size</Label>
                  <Select
                    value={sizeSelectValue}
                    onValueChange={(v) => updateVariant(idx, { size: v === "custom" ? "" : v })}
                    disabled={busy}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="custom">Custom (type below)</SelectItem>
                      {COMMON_SIZES.map((s) => (
                        <SelectItem key={s} value={s}>
                          {s}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Input
                    placeholder="Size value"
                    value={variant.size}
                    onChange={(e) => updateVariant(idx, { size: e.target.value })}
                    disabled={busy}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Colour</Label>
                  <Select
                    value={colorSelectValue}
                    onValueChange={(v) => updateVariant(idx, { color: v === "custom" ? "" : v })}
                    disabled={busy}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="custom">Custom (type below)</SelectItem>
                      {COMMON_COLORS.map((c) => (
                        <SelectItem key={c} value={c}>
                          {c}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Input
                    placeholder="Colour name"
                    value={variant.color}
                    onChange={(e) => updateVariant(idx, { color: e.target.value })}
                    disabled={busy}
                  />
                  {variant.color.trim() ? (
                    <div className="inline-flex items-center gap-2 text-xs text-muted-foreground">
                      <span
                        className="h-4 w-4 rounded-full border border-black/20"
                        style={{ backgroundColor: resolveSwatchColor(variant.color) }}
                        aria-hidden
                      />
                      Preview
                    </div>
                  ) : null}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Price (GHc)</Label>
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      value={variant.price}
                      onChange={(e) => updateVariant(idx, { price: e.target.value })}
                      disabled={busy}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Stock</Label>
                    <Input
                      type="number"
                      min="0"
                      step="1"
                      value={variant.stock}
                      onChange={(e) => updateVariant(idx, { stock: e.target.value })}
                      disabled={busy}
                      required
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1.5">
                    <Label className="text-xs">SKU</Label>
                    <Input
                      placeholder="Auto if blank"
                      value={variant.sku}
                      onChange={(e) => updateVariant(idx, { sku: e.target.value })}
                      disabled={busy}
                      className="font-mono text-xs"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Compare-at</Label>
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      value={variant.compareAt}
                      onChange={(e) => updateVariant(idx, { compareAt: e.target.value })}
                      disabled={busy}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <section
        aria-labelledby="product-visibility-heading"
        className="space-y-4 rounded-[var(--radius-lg)] border-2 border-black/10 bg-white p-4 shadow-sm md:p-6"
      >
        <div className="border-l-4 border-black pl-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">Step 4</p>
          <h2 id="product-visibility-heading" className="font-serif-display text-xl font-semibold tracking-tight text-black">
            Visibility & merchandising
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Draft products stay hidden from the shop. Badges highlight promos; SEO fields help search results.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label className="block">Status</Label>
            <div className="flex items-center gap-2 rounded-[var(--radius-md)] border border-border bg-neutral-50/50 px-3 py-2">
              <Switch id="isActive" checked={isActive} onCheckedChange={setIsActive} disabled={busy} />
              <Label htmlFor="isActive" className="text-sm">
                {isActive ? "Active (visible when category allows)" : "Draft (not sold)"}
              </Label>
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="seoTitle">SEO title (optional)</Label>
            <Input
              id="seoTitle"
              value={seoTitle}
              onChange={(e) => setSeoTitle(e.target.value)}
              disabled={busy}
              placeholder="Search engine title"
            />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="seoDescription">SEO description (optional)</Label>
          <Textarea
            id="seoDescription"
            value={seoDescription}
            onChange={(e) => setSeoDescription(e.target.value)}
            disabled={busy}
            className="min-h-[88px]"
            placeholder="Search engine description"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="loveItPoints">{"Why you'll love it (product page)"}</Label>
          <p className="text-xs text-muted-foreground">
            One short line per bullet (e.g. fit, fabric, care). Shown on the product page under the same heading.
            Leave blank to hide that block. Up to 8 lines, 280 characters each.
          </p>
          <Textarea
            id="loveItPoints"
            value={loveItPointsText}
            onChange={(e) => setLoveItPointsText(e.target.value)}
            disabled={busy}
            className="min-h-[120px] font-mono text-sm"
            placeholder={"Double-lined for opacity\nTrue to size\nSnatched corset waist"}
          />
        </div>
        <div className="space-y-2">
          <Label>Badges</Label>
          <div className="flex flex-wrap gap-2">
            {BADGE_OPTIONS.map((badge) => (
              <button
                key={badge}
                type="button"
                onClick={() => toggleBadge(badge)}
                className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                  badges.includes(badge)
                    ? "border-black bg-neutral-100 text-black"
                    : "border-border text-muted-foreground hover:border-black/30"
                }`}
                disabled={busy}
              >
                {badge}
              </button>
            ))}
          </div>
        </div>
        <div className="space-y-2">
          <Label>Shop by occasion tags</Label>
          <p className="text-xs text-muted-foreground">
            These power the homepage &quot;Shop by occasion&quot; cards and `/shop?occasion=...` filtering.
          </p>
          <div className="flex flex-wrap gap-2">
            {OCCASION_OPTIONS.map((occasion) => (
              <button
                key={occasion}
                type="button"
                onClick={() => toggleOccasion(occasion)}
                className={`rounded-full border px-3 py-1 text-xs capitalize transition-colors ${
                  occasions.includes(occasion)
                    ? "border-black bg-neutral-100 text-black"
                    : "border-border text-muted-foreground hover:border-black/30"
                }`}
                disabled={busy}
              >
                {occasion}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section
        aria-labelledby="product-review-heading"
        className="space-y-4 rounded-[var(--radius-lg)] border-2 border-black bg-black p-4 text-white md:p-6"
      >
        <div className="border-l-4 border-white pl-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/80">Step 5</p>
          <h2 id="product-review-heading" className="font-serif-display text-xl font-semibold tracking-tight">
            Review & publish
          </h2>
          <p className="mt-1 text-sm text-white/90">
            {editProduct
              ? "Save when you’re ready — the storefront and PDP update right away."
              : "Confirm totals before creating — you can edit products from the Products list anytime."}
          </p>
        </div>
        <div className="grid gap-4 rounded-[var(--radius-md)] border border-white/25 bg-black/20 p-4 md:grid-cols-3">
          {pendingBulkPreview ? (
            <p className="md:col-span-3 text-xs leading-relaxed text-amber-200/95">
              Step 3 still has one empty variant row, while the bulk generator describes{" "}
              <span className="font-semibold text-white">{pendingBulkPreview.variantCount}</span> combinations.
              {!pendingBulkPreview.hasValidPrice ? (
                <>
                  {" "}
                  Add a <span className="font-medium">Default price (GHc)</span>, then click{" "}
                  <span className="font-medium">Generate variants</span> (or create — we will apply bulk rows once
                  price is set).
                </>
              ) : (
                <>
                  {" "}
                  Click <span className="font-medium">Generate variants</span> to fill the table now, or press{" "}
                  <span className="font-medium">Create product</span> and we will apply them for you.
                </>
              )}
            </p>
          ) : null}
          <div className="space-y-2">
            <Label className="text-white/70">
              Total variants
              {pendingBulkPreview ? " (includes bulk preview)" : ""}
            </Label>
            <Input
              className="border-white/30 bg-white/10 text-white"
              value={String(pendingBulkPreview?.variantCount ?? variants.length)}
              disabled
            />
          </div>
          <div className="space-y-2">
            <Label className="text-white/70">
              Total stock
              {pendingBulkPreview ? " (includes bulk preview)" : ""}
            </Label>
            <Input
              className="border-white/30 bg-white/10 text-white"
              value={String(
                pendingBulkPreview
                  ? pendingBulkPreview.totalStock
                  : variants.reduce((sum, v) => sum + (Number.isFinite(Number(v.stock)) ? Number(v.stock) : 0), 0)
              )}
              disabled
            />
          </div>
          <div className="space-y-2">
            <Label className="text-white/70">Base currency</Label>
            <Input className="border-white/30 bg-white/10 text-white" value="GHc" disabled />
          </div>
        </div>
        {error ? <p className="text-sm text-red-300">{error}</p> : null}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" disabled={busy || categories.length === 0} className="bg-white text-black hover:bg-neutral-200">
              {busy ? (editProduct ? "Saving..." : "Creating...") : editProduct ? "Save changes" : "Create product"}
            </Button>
            {categories.length === 0 ? (
              <p className="text-xs text-white/80">Create a category first before adding products.</p>
            ) : null}
          </div>
          <p className="text-xs text-white/70">
            {imageUrls.length} image{imageUrls.length === 1 ? "" : "s"} · {videoUrls.length} video link
            {videoUrls.length === 1 ? "" : "s"}
          </p>
        </div>
      </section>
    </form>
  );
}

