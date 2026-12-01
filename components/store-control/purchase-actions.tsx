"use client";

import * as React from "react";
import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCart } from "@/components/providers/cart-provider";
import { useStoreControl } from "@/components/store-control/store-control-provider";
import { cn } from "@/lib/utils";

type CartPayload = Parameters<ReturnType<typeof useCart>["addItem"]>[0];

function AddToCartControl({
  productSlug,
  className,
  requiresVariantChoice,
  onAdd,
  onNavigate,
}: {
  productSlug: string;
  className: string;
  requiresVariantChoice: boolean;
  onAdd: () => void;
  onNavigate?: () => void;
}) {
  if (requiresVariantChoice) {
    return (
      <Button asChild size="sm" className={className}>
        <Link href={`/product/${productSlug}`} onClick={() => onNavigate?.()}>
          <ShoppingBag className="h-3.5 w-3.5 shrink-0" />
          Add to cart
        </Link>
      </Button>
    );
  }

  return (
    <Button type="button" size="sm" className={className} onClick={onAdd}>
      <ShoppingBag className="h-3.5 w-3.5 shrink-0" />
      Add to cart
    </Button>
  );
}

export function PurchaseActions({
  productSlug,
  cartPayload,
  className,
  layout = "stack",
  onAfterAdd,
  /** When true (multiple variants), Add to cart opens the PDP for size/color choice. */
  requiresVariantChoice = false,
}: {
  productSlug: string;
  cartPayload: CartPayload;
  className?: string;
  layout?: "stack" | "row";
  onAfterAdd?: () => void;
  requiresVariantChoice?: boolean;
}) {
  const control = useStoreControl();
  const { addItem, openCart } = useCart();

  const addToCart = () => {
    addItem(cartPayload);
    openCart();
    onAfterAdd?.();
  };

  const rowLayout = layout === "row";
  const showCart = control.cartAllowed;

  const cartBtnClass = (flex: boolean) =>
    cn(
      "h-10 min-h-10 gap-2 bg-black text-[11px] font-semibold text-white shadow-[0_8px_24px_-12px_rgba(0,0,0,0.55)] hover:bg-black/90 sm:h-9 sm:min-h-9",
      flex ? "flex-1" : "w-full"
    );

  const buyNowClass = (flex: boolean) =>
    cn(
      "h-10 min-h-10 border-black/20 text-[11px] font-medium sm:h-9 sm:min-h-9",
      flex ? "flex-1" : "mt-2 w-full"
    );

  const pairWrapClass = rowLayout
    ? `flex flex-col gap-2 pt-0.5 sm:flex-row ${className ?? ""}`
    : className;

  if (control.checkoutAllowed) {
    return (
      <div className={pairWrapClass}>
        <AddToCartControl
          productSlug={productSlug}
          className={cartBtnClass(rowLayout)}
          requiresVariantChoice={requiresVariantChoice}
          onAdd={addToCart}
          onNavigate={onAfterAdd}
        />
        <Button asChild variant="outline" size="sm" className={buyNowClass(rowLayout)}>
          <Link href={`/product/${productSlug}`}>Buy now</Link>
        </Button>
      </div>
    );
  }

  // Browse-on: waitlist lives in the presale strip only — not on product cards.
  if (control.browsingAllowed && showCart) {
    return (
      <div className={pairWrapClass}>
        <AddToCartControl
          productSlug={productSlug}
          className={cartBtnClass(rowLayout)}
          requiresVariantChoice={requiresVariantChoice}
          onAdd={addToCart}
          onNavigate={onAfterAdd}
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled
          className={buyNowClass(rowLayout)}
          title="Checkout opens when purchasing is enabled"
        >
          Buy now
        </Button>
      </div>
    );
  }

  if (control.softCloseMode) {
    const message = control.maintenanceMessage.trim();
    if (!message) return null;
    return (
      <p className={`text-center text-xs leading-relaxed text-muted-foreground ${className ?? ""}`}>
        {message}
      </p>
    );
  }

  return null;
}
