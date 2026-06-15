import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { dbGet, seedIfEmpty, getSettings, onSupabaseConfigChange, subscribeRealtime } from '../lib/supabase';
import { DEFAULTS } from '../data/defaults';

const DataCtx = createContext(null);
export const useData = () => useContext(DataCtx);

export function DataProvider({ children }) {
  const [products, setProducts] = useState(DEFAULTS.products);
  const [collections, setCollections] = useState(DEFAULTS.collections);
  const [stories, setStories] = useState(DEFAULTS.stories);
  const [hero, setHero] = useState(DEFAULTS.hero);
  const [subscribers, setSubscribers] = useState([]);
  const [settings, setSettings] = useState(DEFAULTS.site_settings);
  const [loading, setLoading] = useState(true);
  const [sbTick, setSbTick] = useState(0);

  const refresh = useCallback(async () => {
    const [p, c, s, h, sub, set] = await Promise.all([
      dbGet('products'), dbGet('collections'), dbGet('stories'),
      dbGet('hero'), dbGet('subscribers'), getSettings(),
    ]);
    setProducts(Array.isArray(p) ? p : []);
    setCollections(Array.isArray(c) ? c : []);
    setStories(Array.isArray(s) ? s : []);
    setHero(Array.isArray(h) ? h : []);
    setSubscribers(Array.isArray(sub) ? sub : []);
    if (set && Object.keys(set).length) setSettings(set);
  }, []);

  useEffect(() => {
    const off = onSupabaseConfigChange(() => setSbTick((t) => t + 1));
    return () => off();
  }, []);

  useEffect(() => {
    let timer = null;
    const stop = subscribeRealtime(() => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => refresh(), 250);
    });
    (async () => {
      setLoading(true);
      await seedIfEmpty();
      await refresh();
      setLoading(false);
    })();
    return () => {
      if (timer) clearTimeout(timer);
      stop();
    };
  }, [refresh, sbTick]);

  return (
    <DataCtx.Provider value={{
      products, collections, stories, hero, subscribers, settings, loading,
      setSubscribers, setSettings, refresh,
    }}>
      {children}
    </DataCtx.Provider>
  );
}
