/**
 * API origin (no trailing slash).
 * - Non-empty VITE_API_BASE_URL: use that (production / custom backend).
 * - Dev (vite serve): default to direct backend URL so calls work even if the Vite /api proxy fails
 *   (e.g. --host, IPv4/localhost quirks, or tooling that bypasses the dev server).
 * - Production build without env: same-origin relative "/api" (vite preview proxy or your host).
 *
 * Note: This file must NOT be named api.js — Vite's dev proxy matches "/api" and would steal /api.js
 * and forward it to the Express server (which has no /api.js route).
 */
function inferApiBase() {
    const raw = import.meta.env.VITE_API_BASE_URL;
    if (typeof raw === 'string' && raw.trim().length > 0) {
        return raw.trim().replace(/\/$/, '');
    }
    if (import.meta.env.DEV) {
        return 'http://127.0.0.1:3001';
    }
    return '';
}

const rawBase = inferApiBase();

export function apiUrl(path) {
    const p = path.startsWith('/') ? path : `/${path}`;
    return rawBase ? `${rawBase}${p}` : p;
}

/**
 * Fetch and parse JSON safely. Avoids throwing when the proxy returns HTML (404 page) or the backend is down.
 * @returns {{ ok: boolean, status: number, data: unknown }}
 */
export async function fetchJson(url, options = {}) {
    let res;
    try {
        res = await fetch(url, options);
    } catch (e) {
        console.error('Network error:', url, e);
        return { ok: false, status: 0, data: null };
    }
    const text = await res.text();
    if (!text) {
        return { ok: res.ok, status: res.status, data: null };
    }
    try {
        const data = JSON.parse(text);
        return { ok: res.ok, status: res.status, data };
    } catch {
        console.error('Non-JSON response:', url, res.status, text.slice(0, 300));
        return { ok: false, status: res.status, data: null };
    }
}
