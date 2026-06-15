import { createClient } from '@supabase/supabase-js';
import { DEFAULTS } from '../data/defaults';

const DEFAULT_SB_URL = 'https://bfgynclddehatuwfxehr.supabase.co';
const DEFAULT_SB_KEY = 'sb_publishable_w0MOh_ROJPEEdHTy4KSFxw_jv5H2Ex9';

let supabase = null;
const configListeners = new Set();

export const MEDIA_BUCKET = 'media';
const TABLES = ['products', 'collections', 'stories', 'hero', 'subscribers', 'site_settings'];
const FALLBACK_ON_EMPTY = new Set(['products', 'collections', 'stories', 'hero']);

function lsKey(t) { return 'astra_' + t; }

export function getSupabaseConfig() {
  let url = import.meta.env.VITE_SUPABASE_URL || DEFAULT_SB_URL;
  let key = import.meta.env.VITE_SUPABASE_ANON_KEY || DEFAULT_SB_KEY;
  try {
    url = localStorage.getItem('sb_url') || url;
    key = localStorage.getItem('sb_key') || key;
  } catch (e) {}
  return { url, key };
}

export function onSupabaseConfigChange(fn) {
  configListeners.add(fn);
  return () => configListeners.delete(fn);
}

export function configureSupabase(url, key) {
  const u = (url || '').trim();
  const k = (key || '').trim();
  if (!u || !k) {
    supabase = null;
    for (const fn of configListeners) fn(getSupabaseConfig());
    return null;
  }
  try {
    supabase = createClient(u, k, {
      auth: { persistSession: true, autoRefreshToken: true },
    });
    try {
      localStorage.setItem('sb_url', u);
      localStorage.setItem('sb_key', k);
    } catch (e) {}
  } catch (e) {
    supabase = null;
  }
  for (const fn of configListeners) fn(getSupabaseConfig());
  return supabase;
}

export function getSupabaseClient() {
  return supabase;
}

export async function testSupabaseConnection() {
  if (!supabase) return { ok: false, message: 'Not configured' };
  try {
    const { error } = await supabase.from('products').select('id').limit(1);
    if (error) return { ok: false, message: error.message };
    return { ok: true, message: 'Connected successfully!' };
  } catch (e) {
    return { ok: false, message: e?.message || 'Connection failed' };
  }
}

export function subscribeRealtime(onChange) {
  if (!supabase) return () => {};
  const channel = supabase.channel('astra-realtime');
  for (const table of TABLES) {
    channel.on(
      'postgres_changes',
      { event: '*', schema: 'public', table },
      (payload) => onChange(table, payload)
    );
  }
  channel.subscribe();
  return () => {
    try { supabase.removeChannel(channel); } catch (e) {}
  };
}

export function loadLocal(table) {
  try {
    const s = localStorage.getItem(lsKey(table));
    if (s) {
      const v = JSON.parse(s);
      if (Array.isArray(v) && v.length === 0 && Array.isArray(DEFAULTS[table]) && DEFAULTS[table].length) {
        return structuredClone(DEFAULTS[table]);
      }
      return v;
    }
  } catch (e) {}
  return DEFAULTS[table] ? structuredClone(DEFAULTS[table]) : [];
}
function saveLocal(table, rows) {
  try { localStorage.setItem(lsKey(table), JSON.stringify(rows)); } catch (e) {}
}

// Read from Supabase first; fall back to local/defaults when offline.
export async function dbGet(table) {
  if (supabase) {
    try {
      const { data, error } = await supabase.from(table).select('*');
      if (!error && data) {
        if (Array.isArray(data) && data.length === 0 && FALLBACK_ON_EMPTY.has(table)) {
          return loadLocal(table);
        }
        if (Array.isArray(data) && data.length > 0) saveLocal(table, data);
        return data;
      }
    } catch (e) { console.warn('dbGet', table, e); }
  }
  return loadLocal(table);
}

// Optimistic upsert: update local immediately, sync to Supabase in background.
export async function dbUpsert(table, item, opts = {}) {
  const rows = loadLocal(table);
  const i = rows.findIndex((r) => r.id === item.id);
  if (i >= 0) rows[i] = item; else rows.push(item);
  saveLocal(table, rows);
  if (supabase) {
    try {
      const { error } = await supabase.from(table).upsert(item);
      if (error) {
        console.warn('upsert', table, error.message);
        if (opts.throwOnError) throw new Error(error.message);
      }
    } catch (e) { console.warn('upsert failed', table, e); }
  }
  return rows;
}

export async function dbDelete(table, id, opts = {}) {
  const rows = loadLocal(table).filter((r) => r.id !== id);
  saveLocal(table, rows);
  if (supabase) {
    try {
      const { error } = await supabase.from(table).delete().eq('id', id);
      if (error) {
        console.warn('delete failed', table, error.message);
        if (opts.throwOnError) throw new Error(error.message);
      }
    } catch (e) { console.warn('delete failed', table, e); }
  }
  return rows;
}

// Seed defaults into Supabase the first time a table is empty.
export async function seedIfEmpty() {
  if (!supabase) return;
  for (const table of ['products', 'collections', 'stories', 'hero']) {
    try {
      const { data, error } = await supabase.from(table).select('id').limit(1);
      if (!error && (!data || data.length === 0) && DEFAULTS[table]?.length) {
        await supabase.from(table).upsert(DEFAULTS[table]);
      }
    } catch (e) { console.warn('seed', table, e); }
  }
}

// Upload a file to Supabase Storage, return its public URL.
export async function uploadMedia(file) {
  if (!supabase) throw new Error('Supabase not connected');
  const ext = (file.name.split('.').pop() || 'bin').toLowerCase();
  const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await supabase.storage.from(MEDIA_BUCKET).upload(path, file, {
    cacheControl: '3600', upsert: false, contentType: file.type || undefined,
  });
  if (error) throw error;
  const { data } = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(path);
  return data.publicUrl;
}

export async function getSettings() {
  if (supabase) {
    try {
      const { data, error } = await supabase.from('site_settings').select('*').eq('id', 'main').maybeSingle();
      if (!error && data) { saveLocal('site_settings', [data]); return data; }
    } catch (e) { console.warn('getSettings', e); }
  }
  const local = loadLocal('site_settings');
  return Array.isArray(local) ? (local[0] || {}) : local;
}

export async function saveSettings(settings, opts = {}) {
  const row = { id: 'main', ...settings };
  saveLocal('site_settings', [row]);
  if (supabase) {
    try {
      const { error } = await supabase.from('site_settings').upsert(row);
      if (error) {
        console.warn('saveSettings', error.message);
        if (opts.throwOnError) throw new Error(error.message);
      }
    } catch (e) { console.warn('saveSettings', e); }
  }
  return row;
}

export { TABLES };

configureSupabase(getSupabaseConfig().url, getSupabaseConfig().key);
