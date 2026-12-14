import axios, { AxiosInstance } from 'axios';
import { getLocale, t } from '../i18n';
import { getApiBase, getStrict } from '../config';
import { load, save } from '../storage';
import type {
  Receipt,
  Purchase,
  UserPreferences,
} from '../types';


export interface IdentityInput { name: string | null; city: string | null; postcode: string | null; platform: string | null }
export interface Identity extends IdentityInput { first_seen: string | null; last_seen: string | null }

export class MieuxAPI {
  private client: AxiosInstance;
  private sessionId: string | null = null;
  private country = 'FR';  // which market the shopper is in: picks the product database on the server

  // Anonymous session so scanning works without an account; persisted through the platform storage adapter.
  private static anonymousSession(): string {
    let id = load<string | null>('fiq_session_id', null);
    if (!id) { id = 'anon-' + Math.random().toString(36).slice(2) + Date.now().toString(36); save('fiq_session_id', id); }
    return id;
  }

  constructor() {
    this.client = axios.create({
      timeout: 25000,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    this.client.interceptors.request.use((config) => {
      config.baseURL = getApiBase();
      config.headers['X-Lang'] = getLocale();
      config.headers['X-Country'] = this.country;
      config.headers['X-Session-Id'] = this.sessionId ?? MieuxAPI.anonymousSession();
      if ((config.method ?? '').toLowerCase() === 'post') {
        // Same request twice within 10 s (double tap, automatic retry) carries the same key, so the server can answer once.
        const raw = `${config.url}|${typeof config.data === 'string' ? config.data : JSON.stringify(config.data ?? '')}|${Math.floor(Date.now() / 10000)}`;
        let h = 5381; for (let i = 0; i < raw.length; i++) h = ((h * 33) ^ raw.charCodeAt(i)) >>> 0;
        config.headers['Idempotency-Key'] = h.toString(36) + raw.length.toString(36);
      }
      return config;
    });

    // The local server can be restarting or briefly busy: retry a few times before giving up, then say so in plain words instead of "Network Error".
    this.client.interceptors.response.use(undefined, async (error) => {
      const cfg = error?.config;
      if (!cfg) throw error;
      const status = error?.response?.status;
      // Busy or restarting server (429/502/503/504): wait as long as it asks (capped) and try again before reporting a failure.
      if (status === 429 || status === 502 || status === 503 || status === 504) {
        cfg.__busy = (cfg.__busy ?? 0) + 1;
        if (cfg.__busy <= 3) {
          const ra = Number(error.response.headers?.['retry-after']);
          await new Promise((r) => setTimeout(r, Math.min(Number.isFinite(ra) && ra > 0 ? ra * 1000 : 800 * cfg.__busy, 8000)));
          return this.client.request(cfg);
        }
      }
      if (error?.response) throw error;
      cfg.__retries = (cfg.__retries ?? 0) + 1;
      if (cfg.__retries <= 3) {
        await new Promise((r) => setTimeout(r, 600 * cfg.__retries));
        return this.client.request(cfg);
      }
      error.message = t('net.down');
      throw error;
    });
  }

  setSessionId(sessionId: string) {
    this.sessionId = sessionId;
  }

  // Product endpoints
  async getProduct(barcode: string, approximate = false) {
    const response = await this.client.get(`/products/${barcode}`, { params: { approximate, strict: getStrict() } });
    return response.data;
  }

  /** Approximate web price (and the supermarkets it was found at) for a product with no observed price. */
  async getWebPrice(barcode: string) {
    const response = await this.client.get(`/products/${barcode}/web-price`);
    return response.data?.price ?? null;
  }

  /** One row's price, fast: 30 s at most, and no automatic retry (the generic retry would triple a slow search). Null when nothing is found or it times out. */
  async getWebPriceQuick(barcode: string) {
    try {
      const response = await this.client.get(`/products/${barcode}/web-price`, { timeout: 30000, __retries: 3 } as any);
      return response.data?.price ?? null;
    } catch { return null; }
  }

  /** Batched approximate prices, including lookups which are still running. */
  async getWebPriceBatch(barcodes: string[], signal?: AbortSignal): Promise<{ prices: Record<string, any>; pending: string[] }> {
    // The server spends at most eight seconds waiting for shared searches. Do not let
    // the generic retry interceptor turn that into several overlapping searches.
    const response = await this.client.post('/web-prices', { barcodes }, { signal, timeout: 12000, __retries: 3 } as any);
    const data = response.data ?? {};
    return {
      prices: data.prices && typeof data.prices === 'object' ? data.prices : {},
      pending: Array.isArray(data.pending) ? data.pending.filter((code: unknown): code is string => typeof code === 'string') : [],
    };
  }

  /** Compatibility helper for callers that only need completed prices. */
  async getWebPrices(barcodes: string[]) {
    return (await this.getWebPriceBatch(barcodes)).prices;
  }

  async searchProducts(query: string) {
    const response = await this.client.get('/search', { params: { q: query } });
    return response.data;
  }

  async storePrices(barcode: string, lat: number, lon: number, radius_km = 25) {
    const response = await this.client.post(`/products/${barcode}/store-prices`, { lat, lon, radius_km });
    return response.data;
  }

  async retailers(barcode: string, lat: number, lon: number, radius_km = 15, chains: string[] = []) {
    const response = await this.client.post(`/products/${barcode}/retailers`, { lat, lon, radius_km, chains });
    return response.data;
  }

  async confirmListing(barcode: string, chain_id: string) {
    const response = await this.client.post(`/products/${barcode}/listings`, { chain_id });
    return response.data;
  }

  async substitutionVerdict(barcode: string, alt_id: string, verdict: 'ok' | 'not_comparable') {
    const response = await this.client.post(`/products/${barcode}/substitutions`, { alt_id, verdict });
    return response.data;
  }

  /** +1 on the single "Get started" total (no user, no device is recorded). Never throws. */
  async countOnboarding() {
    try { await this.client.post('/usage/onboarding'); } catch { /* best effort */ }
  }

  async flagCategory(barcode: string, suggested_type?: string) {
    const response = await this.client.post(`/products/${barcode}/category-flag`, { suggested_type: suggested_type ?? null });
    return response.data;
  }

  async contribute(barcode: string, data: Record<string, unknown>) {
    const response = await this.client.post(`/products/${barcode}/contribute`, data);
    return response.data;
  }

  async clearContribution(barcode: string) {
    const response = await this.client.delete(`/products/${barcode}/contribute`);
    return response.data;
  }

  async getAlternatives(barcode: string, request: any) {
    const response = await this.client.post(`/products/${barcode}/alternatives`, { ...request, strict_additives: getStrict() });
    return response.data;
  }

  /** Optional news by email: stored only with the consent box ticked. */
  async subscribeNews(email: string, consent: boolean) {
    const response = await this.client.post('/newsletter', { email, consent });
    return response.data;
  }
  async sendFeedback(body: { kind: string; message: string; barcode?: string; path?: string; version?: string }) {
    const response = await this.client.post('/feedback', body);
    return response.data;
  }
  async unsubscribeNews(email: string, token: string) {
    const response = await this.client.delete('/newsletter', { params: { email, token } });
    return response.data;
  }

  async compareProducts(productIds: string[], approximate = false) {
    const response = await this.client.post('/comparisons', { product_ids: productIds, approximate });
    return response.data;
  }

  // Scan endpoints
  async addScan(barcode: string) {
    const response = await this.client.post('/scans', { barcode });
    return response.data;
  }

  async getScans() {
    const response = await this.client.get('/scans');
    return response.data;
  }

  // Receipt endpoints
  async previewReceipt(lines: any[]) {
    const response = await this.client.post('/receipts/preview', { lines });
    return response.data;
  }

  async confirmReceipt(receipt: any) {
    const response = await this.client.post('/receipts/confirm', receipt);
    return response.data;
  }

  async getReceipts(): Promise<{ receipts: Receipt[] }> {
    const response = await this.client.get('/receipts');
    return response.data;
  }

  async deleteReceipt(id: number) {
    const response = await this.client.delete(`/receipts/${id}`);
    return response.data;
  }

  async getPurchases(): Promise<{ purchases: Purchase[]; recorded_spending_cents: number; note: string }> {
    const response = await this.client.get('/purchases');
    return response.data;
  }

  async getStorePrices(barcode: string, loc: { lat: number; lon: number; radius_km: number }) {
    const response = await this.client.post(`/products/${barcode}/store-prices`, loc);
    return response.data;
  }

  async geocode(postcode: string) {
    const response = await this.client.post('/geocode', { postcode });
    return response.data;
  }

  setCountry(c: string) { this.country = c === 'US' ? 'US' : 'FR'; }

  async searchAddress(q: string): Promise<{ label: string; city: string; postcode: string | null; lat: number; lon: number; exact: boolean }[]> {
    const response = await this.client.post('/address', { query: q });
    return response.data;
  }

  async addPrice(barcode: string, priceCents: number) {
    const response = await this.client.post(`/products/${barcode}/prices`, { price_cents: priceCents });
    return response.data;
  }

  async deletePrice(id: number) {
    const response = await this.client.delete(`/prices/${id}`);
    return response.data;
  }

  async explain(originalId: string, altId: string) {
    const response = await this.client.post('/explain', { original_id: originalId, alt_id: altId });
    return response.data;
  }

  /** Plain-language explanation of a product's quality score, rephrased by a model and guarded by the computed facts. */
  async scoreExplain(barcode: string) {
    const response = await this.client.post('/score-explain', { barcode });
    return response.data;
  }

  async getBudget() {
    const response = await this.client.get('/budget');
    return response.data;
  }

  async putBudget(cfg: { period: string; amount_cents: number; style: string; savings_goal_cents: number | null; categories?: Record<string, number> }) {
    const response = await this.client.put('/me/budget', cfg);
    return response.data;
  }

  async deleteBudget() {
    const response = await this.client.delete('/me/budget');
    return response.data;
  }

  async chooseSaving(body: { original_id: string; alt_id: string; expected_saving_cents: number; original_per100_cents: number | null }) {
    const response = await this.client.post('/savings/choose', body);
    return response.data;
  }

  async getInsights() {
    const response = await this.client.get('/insights');
    return response.data;
  }

  // Who is using the app: first name and city, saved without an account so the profile is not lost
  // with the browser storage. Nothing else leaves the device through this endpoint.
  async getIdentity(): Promise<Identity> {
    const response = await this.client.get('/me/profile');
    return response.data;
  }

  async putIdentity(p: IdentityInput) {
    const response = await this.client.put('/me/profile', p);
    return response.data;
  }

  // Preferences endpoints
  async getPreferences(): Promise<UserPreferences> {
    const response = await this.client.get('/me/preferences');
    return response.data;
  }

  async updatePreferences(prefs: UserPreferences) {
    const response = await this.client.put('/me/preferences', prefs);
    return response.data;
  }

  // User data endpoints
  async exportData() {
    const response = await this.client.get('/me/export');
    return response.data;
  }

  async deleteAccount() {
    const response = await this.client.delete('/me');
    return response.data;
  }
}

export const api = new MieuxAPI();
