'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Product } from '@/components/ProductCard';

export type CartItem = {
  product: Product;
  quantity: number;
  size?: string;
};

const isLine = (item: CartItem, productId: string, size = '') =>
  item.product.id === productId && (item.size ?? '') === size;

type CartState = {
  items: CartItem[];
  favorites: string[];
  addItem: (product: Product, size?: string, quantity?: number) => boolean;
  removeItem: (productId: string, size?: string) => void;
  updateQuantity: (productId: string, quantity: number, size?: string) => void;
  toggleFavorite: (productId: string) => void;
  clearCart: () => void;
};

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      favorites: [],
      addItem: (product, size, quantity = 1) => {
        const existing = get().items.find((item) => isLine(item, product.id, size));
        // El stock es compartido entre todas las tallas.
        const currentQty = get()
          .items.filter((item) => item.product.id === product.id)
          .reduce((sum, item) => sum + item.quantity, 0);
        if (currentQty + quantity > product.stock) return false;
        set((state) => {
          if (existing) {
            return {
              items: state.items.map((item) =>
                isLine(item, product.id, size)
                  ? { ...item, quantity: item.quantity + quantity, product }
                  : item
              ),
            };
          }
          return { items: [...state.items, { product, quantity, size }] };
        });
        return true;
      },
      removeItem: (productId, size) =>
        set((state) => ({
          items: state.items.filter((item) => !isLine(item, productId, size)),
        })),
      updateQuantity: (productId, quantity, size) =>
        set((state) => {
          const otherSizesQty = state.items
            .filter((item) => item.product.id === productId && !isLine(item, productId, size))
            .reduce((sum, item) => sum + item.quantity, 0);
          return {
            items:
              quantity <= 0
                ? state.items.filter((item) => !isLine(item, productId, size))
                : state.items.map((item) =>
                    isLine(item, productId, size)
                      ? { ...item, quantity: Math.max(1, Math.min(quantity, item.product.stock - otherSizesQty)) }
                      : item
                  ),
          };
        }),
      toggleFavorite: (productId) =>
        set((state) => ({
          favorites: state.favorites.includes(productId)
            ? state.favorites.filter((id) => id !== productId)
            : [...state.favorites, productId],
        })),
      clearCart: () => set({ items: [] }),
    }),
    { name: 'peru-moda-cart' }
  )
);
