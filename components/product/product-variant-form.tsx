"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { StorefrontProduct } from "@/lib/catalog/storefront-product";
import {
  isStorefrontProductInStock,
  isVariantInStock,
} from "@/lib/catalog/storefront-product";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useCart } from "@/components/providers/cart-provider";
import { Price } from "@/components/store/price";
import { SoldOutMessage, SoldOutNotice } from "@/components/store/sold-out-message";
import { RestockNotifyDialog } from "@/components/store/restock-notify-dialog";
import { PurchaseActions } from "@/components/store-control/purchase-actions";
import { useStoreControl } from "@/components/store-control/store-control-provider";
import { shouldShowRestockNotify } from "@/lib/restock-notifications/ui";
import { Check, Minus, Plus, ShoppingBag } from "lucide-react";
import { cn } from "@/lib/utils";
import { resolveSwatchColor } from "@/lib/color-swatch";
import { sortProductSizes } from "@/lib/catalog/product-size-order";

const MAX_QTY = 10;

function variantMatchesSelection(
  variant: StorefrontProduct["variants"][number],
  size: string,
  color: string,
  sizes: string[],
  colors: string[]
) {
  return (
    (sizes.length ? variant.size === size : true) &&
    (colors.length ? variant.color === color : true)
  );
}

export function ProductVariantForm({ product }: { product: StorefrontProduct }) {
  const router = useRouter();
  const control = useStoreControl();
  const { addItem, openCart, beginBuyNowCheckout } = useCart();
  const sizes = sortProductSizes(product.variants.map((v) => v.size));
  const colors = Array.from(
    new Set(product.variants.map((v) => v.color).filter(Boolean))
  ) as string[];

  // Prefer the first in-stock variant so Add to cart / Buy now start usable.
  const defaultVariant =
    product.variants.find((v) => isVariantInStock(v)) ?? product.variants[0];

  const [size, setSize] = React.useState(defaultVariant?.size ?? sizes[0] ?? "");
  const [color, setColor] = React.useState(
    defaultVariant?.color ?? colors[0] ?? ""
  );
  const [qty, setQty] = React.useState(1);

  const variant = React.useMemo(() => {
    const exact = product.variants.find((v) =>
      variantMatchesSelection(v, size, color, sizes, colors)
    );
    if (exact) return exact;

    return product.variants.find((v) => isVariantInStock(v)) ?? product.variants[0];
  }, [product.variants, size, color, sizes, colors]);

  React.useEffect(() => {
    const exact = product.variants.find((v) =>
      variantMatchesSelection(v, size, color, sizes, colors)
    );
    if (exact) return;

    if (sizes.length && variant.size && variant.size !== size) {
      setSize(variant.size);
    }
    if (colors.length && variant.color && variant.color !== color) {
      setColor(variant.color);
    }
  }, [product.variants, variant.id, variant.size, variant.color, sizes.length, colors.length, size, color]);

  const sizeIsAvailable = React.useCallback(
    (s: string) =>
      product.variants.some(
        (v) =>
          v.size === s &&
          (!colors.length || !color || v.color === color) &&
          isVariantInStock(v)
      ),
    [color, colors.length, product.variants]
  );

  const colorIsAvailable = React.useCallback(
    (c: string) =>
      product.variants.some(
        (v) =>
          v.color === c &&
          (!sizes.length || !size || v.size === size) &&
          isVariantInStock(v)
      ),
    [product.variants, size, sizes.length]
  );

  const oos = !isVariantInStock(variant);
  const productSoldOut = !isStorefrontProductInStock(product);
  const showRestockNotify = shouldShowRestockNotify(product);
  const [restockOpen, setRestockOpen] = React.useState(false);
  const quantityMax = oos ? 1 : MAX_QTY;
  const safeQty = Math.min(qty, quantityMax);

  React.useEffect(() => {
    if (safeQty !== qty) setQty(safeQty);
  }, [safeQty, qty]);

  function lineForVariant(nextQty: number) {
    return {
      variantId: variant.id,
      productId: product.id,
      productSlug: product.slug,
      name: product.name,
      image: product.images[0],
      size: variant.size,
      color: variant.color,
      quantity: nextQty,
      unitPriceGhs: variant.price_ghs,
      selected: true as const,
    };
  }

  function addVariantToCart(nextQty: number) {
    if (oos) return;
    addItem(lineForVariant(nextQty));
  }

  function buyNow(nextQty: number) {
    if (oos) return;
    beginBuyNowCheckout([lineForVariant(nextQty)]);
    router.push("/checkout");
  }

  return (
    <div className="space-y-5">
      {oos ? (
        <SoldOutNotice
          productSoldOut={productSoldOut}
          size={variant.size}
          color={variant.color}
        />
      ) : null}
      {sizes.length > 0 ? (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3">
            <Label className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Size</Label>
            <Link href="/contact?topic=size-guide" className="text-xs text-navy underline-offset-4 hover:underline">
              Size Guide
            </Link>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {sizes.map((s) => {
              const selected = s === size;
              const available = sizeIsAvailable(s);
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSize(s)}
                  title={available ? undefined : "Sold out"}
                  className={cn(
                    "inline-flex min-w-11 flex-col items-center justify-center rounded-full border px-3 py-2 text-sm transition-colors",
                    selected
                      ? "border-black bg-black text-white"
                      : "border-border bg-background text-foreground hover:border-black/30",
                    !available && !selected && "opacity-35",
                    !available && selected && "border-muted-foreground bg-muted text-muted-foreground"
                  )}
                  aria-label={available ? `Select size ${s}` : `Size ${s}, sold out`}
                >
                  <span>{s}</span>
                  {!available ? (
                    <span className="mt-0.5 text-[9px] font-normal uppercase tracking-wide opacity-80">
                      Sold out
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
      {colors.length > 0 ? (
        <div className="space-y-2">
          <Label className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Colour</Label>
          <div className="flex items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {colors.map((c) => {
                const active = c === color;
                const available = colorIsAvailable(c);
                const swatch = resolveSwatchColor(c);
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    title={available ? undefined : "Sold out"}
                    className={cn(
                      "relative h-8 w-8 rounded-full border border-border/70 transition-transform duration-200",
                      "hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy/60",
                      active && "ring-2 ring-black/70 ring-offset-2",
                      !available && !active && "opacity-35",
                      !available && active && "ring-muted-foreground/50"
                    )}
                    aria-label={available ? `Select colour ${c}` : `Colour ${c}, sold out`}
                  >
                    <span className="absolute inset-[3px] rounded-full border border-black/10" style={{ backgroundColor: swatch }} />
                  </button>
                );
              })}
            </div>
            <p className="text-sm text-muted-foreground">{color || "Select colour"}</p>
          </div>
        </div>
      ) : null}

      <div className="flex items-center justify-between gap-4 border-y border-border py-3">
        <Price
          amountGhs={variant.price_ghs}
          compareAtGhs={variant.compare_at_ghs}
        />
        {oos ? <SoldOutMessage /> : null}
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <Label className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Quantity</Label>
          <div className="inline-flex items-center rounded-full border border-border/80 bg-background p-1">
            <button
              type="button"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full hover:bg-muted disabled:opacity-40"
              onClick={() => setQty((n) => Math.max(1, n - 1))}
              disabled={safeQty <= 1 || oos}
              aria-label="Decrease quantity"
            >
              <Minus className="h-4 w-4" />
            </button>
            <span className="min-w-8 text-center text-sm tabular-nums">{safeQty}</span>
            <button
              type="button"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full hover:bg-muted disabled:opacity-40"
              onClick={() => setQty((n) => Math.min(quantityMax, n + 1))}
              disabled={safeQty >= quantityMax || oos}
              aria-label="Increase quantity"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </div>

        {control.checkoutAllowed || (control.cartAllowed && !control.waitlistAllowed) ? (
          <>
            <Button
              type="button"
              size="lg"
              className="flex w-full items-center justify-center gap-2 rounded-[var(--radius-lg)] bg-black font-semibold text-white shadow-[0_14px_32px_-20px_rgba(0,0,0,0.72)] transition-transform hover:-translate-y-[1px] hover:bg-black/90"
              disabled={oos}
              onClick={() => {
                addVariantToCart(safeQty);
                openCart();
              }}
            >
              <ShoppingBag className="h-4 w-4 shrink-0" />
              Add to cart
            </Button>
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="w-full rounded-[var(--radius-lg)] border-black/25 bg-white font-medium transition-colors hover:bg-muted"
              disabled={oos || !control.checkoutAllowed}
              title={
                control.checkoutAllowed
                  ? undefined
                  : "Checkout opens when purchasing is enabled"
              }
              onClick={() => {
                if (!control.checkoutAllowed) return;
                buyNow(safeQty);
              }}
            >
              Buy now
            </Button>
          </>
        ) : (
          <PurchaseActions
            productSlug={product.slug}
            cartPayload={{
              variantId: variant.id,
              productId: product.id,
              productSlug: product.slug,
              name: product.name,
              image: product.images[0] ?? "/file.svg",
              size: variant.size,
              color: variant.color,
              quantity: safeQty,
              unitPriceGhs: variant.price_ghs,
            }}
          />
        )}

        {showRestockNotify ? (
          <>
            <Button
              type="button"
              size="lg"
              className="w-full rounded-[var(--radius-lg)] bg-black font-semibold text-white shadow-[0_14px_32px_-20px_rgba(0,0,0,0.72)] transition-transform hover:-translate-y-[1px] hover:bg-black/90"
              onClick={() => setRestockOpen(true)}
            >
              Notify Me When Available
            </Button>
            <RestockNotifyDialog
              product={product}
              open={restockOpen}
              onOpenChange={setRestockOpen}
            />
          </>
        ) : null}
      </div>

      {(product.love_it_points ?? []).filter(Boolean).length > 0 ? (
        <div className="rounded-[var(--radius-lg)] border border-border bg-muted/30 p-4">
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">{"Why you'll love it"}</p>
          <ul className="mt-3 space-y-2.5 text-sm text-foreground/85">
            {(product.love_it_points ?? [])
              .map((s) => s.trim())
              .filter(Boolean)
              .map((line, idx) => (
                <li key={`${idx}-${line.slice(0, 24)}`} className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden />
                  <span>{line}</span>
                </li>
              ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
