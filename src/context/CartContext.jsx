import { createContext, useContext, useEffect, useState, useCallback } from 'react';

const CartCtx = createContext(null);
export const useCart = () => useContext(CartCtx);

export function CartProvider({ children }) {
  const [cart, setCart] = useState(() => {
    try { return JSON.parse(localStorage.getItem('astra_cart') || '[]'); } catch { return []; }
  });
  const [open, setOpen] = useState(false);

  useEffect(() => {
    localStorage.setItem('astra_cart', JSON.stringify(cart));
  }, [cart]);

  const addToCart = useCallback((product, size, qty = 1) => {
    const key = product.id + '-' + size;
    setCart((c) => {
      const ex = c.find((i) => i.key === key);
      if (ex) return c.map((i) => i.key === key ? { ...i, qty: i.qty + qty } : i);
      return [...c, { key, productId: product.id, title: product.title, price: product.price, image: product.image, size, qty }];
    });
    setOpen(true);
  }, []);

  const removeFromCart = useCallback((key) => setCart((c) => c.filter((i) => i.key !== key)), []);
  const updateQty = useCallback((key, delta) => {
    setCart((c) => c.map((i) => i.key === key ? { ...i, qty: Math.max(0, i.qty + delta) } : i).filter((i) => i.qty > 0));
  }, []);

  const count = cart.reduce((s, i) => s + i.qty, 0);
  const subtotal = cart.reduce((s, i) => s + i.price * i.qty, 0);

  return (
    <CartCtx.Provider value={{ cart, count, subtotal, open, setOpen, addToCart, removeFromCart, updateQty }}>
      {children}
    </CartCtx.Provider>
  );
}
