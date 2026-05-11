import { useState, useCallback, useMemo } from "react";
import type { CatalogProduct } from "./useEcommerceCatalog";

export interface CartItem {
  product: CatalogProduct;
  quantity: number;
}

export interface CartTotals {
  subtotal: number;       // Total before VAT
  vatAmount: number;      // Total VAT
  total: number;          // Grand total including VAT
  itemCount: number;      // Number of items
  vatRate: number;        // Default VAT rate used
  totalWeight: number;    // Total weight in kg
}

const STORAGE_KEY = "ecommerce_cart";
const DEFAULT_VAT_RATE = 22;

// Round quantity to nearest valid multiple, respecting min_qty
function roundToMultiple(qty: number, minQty: number, multipleQty: number): number {
  const clamped = Math.max(qty, minQty);
  if (multipleQty <= 1) return clamped;
  return Math.ceil(clamped / multipleQty) * multipleQty;
}

// Load cart from localStorage
function loadCart(): CartItem[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
}

// Save cart to localStorage
function saveCart(items: CartItem[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch (e) {
    console.error("Failed to save cart:", e);
  }
}

export function useEcommerceCart() {
  const [items, setItems] = useState<CartItem[]>(loadCart);

  // Add product to cart
  const addToCart = useCallback((product: CatalogProduct, quantity: number = 1) => {
    const minQty = product.technical_specs?.min_qty || 1;
    const multipleQty = product.technical_specs?.multiple_qty || 1;
    const actualQty = roundToMultiple(quantity, minQty, multipleQty);

    setItems((prev) => {
      const existingIndex = prev.findIndex((item) => item.product.id === product.id);
      
      let newItems: CartItem[];
      if (existingIndex >= 0) {
        // Update existing item
        newItems = [...prev];
        newItems[existingIndex] = {
          ...newItems[existingIndex],
          quantity: newItems[existingIndex].quantity + actualQty,
        };
      } else {
        // Add new item
        newItems = [...prev, { product, quantity: actualQty }];
      }
      
      saveCart(newItems);
      return newItems;
    });
  }, []);

  // Update item quantity
  const updateQuantity = useCallback((productId: string, quantity: number) => {
    setItems((prev) => {
      const item = prev.find((i) => i.product.id === productId);
      if (!item) return prev;

      const minQty = item.product.technical_specs?.min_qty || 1;
      const multipleQty = item.product.technical_specs?.multiple_qty || 1;
      const actualQty = roundToMultiple(quantity, minQty, multipleQty);

      const newItems = prev.map((i) =>
        i.product.id === productId ? { ...i, quantity: actualQty } : i
      );
      
      saveCart(newItems);
      return newItems;
    });
  }, []);

  // Remove item from cart
  const removeFromCart = useCallback((productId: string) => {
    setItems((prev) => {
      const newItems = prev.filter((item) => item.product.id !== productId);
      saveCart(newItems);
      return newItems;
    });
  }, []);

  // Clear entire cart
  const clearCart = useCallback(() => {
    setItems([]);
    saveCart([]);
  }, []);

  // Calculate totals
  const totals = useMemo<CartTotals>(() => {
    let subtotal = 0;
    let vatAmount = 0;
    let itemCount = 0;
    let totalWeight = 0;

    for (const item of items) {
      const priceExVat = item.product.price_ex_vat || 0;
      const vatRate = item.product.vat_rate || DEFAULT_VAT_RATE;
      const lineSubtotal = priceExVat * item.quantity;
      const lineVat = lineSubtotal * (vatRate / 100);

      subtotal += lineSubtotal;
      vatAmount += lineVat;
      itemCount += item.quantity;
      totalWeight += (item.product.weight_kg || 0) * item.quantity;
    }

    return {
      subtotal: Math.round(subtotal * 100) / 100,
      vatAmount: Math.round(vatAmount * 100) / 100,
      total: Math.round((subtotal + vatAmount) * 100) / 100,
      itemCount,
      vatRate: DEFAULT_VAT_RATE,
      totalWeight: Math.round(totalWeight * 100) / 100,
    };
  }, [items]);

  // Check if product is in cart
  const isInCart = useCallback(
    (productId: string) => items.some((item) => item.product.id === productId),
    [items]
  );

  // Get quantity of product in cart
  const getQuantity = useCallback(
    (productId: string) => items.find((item) => item.product.id === productId)?.quantity || 0,
    [items]
  );

  return {
    items,
    totals,
    addToCart,
    updateQuantity,
    removeFromCart,
    clearCart,
    isInCart,
    getQuantity,
    isEmpty: items.length === 0,
  };
}
