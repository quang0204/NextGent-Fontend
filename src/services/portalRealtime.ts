import axios from 'axios';
import { API_BASE_URL } from './apiClient';

export type PortalRealtimeDomain =
  | 'ORDERS'
  | 'SHIPMENTS'
  | 'RETURNS'
  | 'INVENTORY'
  | 'REVIEWS'
  | 'DASHBOARD'
  | string;

export interface PortalRealtimeEvent {
  eventId: string;
  domain: PortalRealtimeDomain;
  action: string;
  referenceCode?: string;
  message?: string;
  timestamp?: string;
}

export type PortalConnectionState = 'LIVE' | 'RECONNECTING' | 'OFFLINE';

type EventListener = (event: PortalRealtimeEvent) => void;
type StateListener = (state: PortalConnectionState) => void;
type ManualRefreshListener = () => void;

class PortalRealtimeClient {
  private eventListeners = new Set<EventListener>();
  private stateListeners = new Set<StateListener>();
  private manualRefreshListeners = new Set<ManualRefreshListener>();
  private state: PortalConnectionState = 'OFFLINE';
  private abortController: AbortController | null = null;
  private reconnectTimer: number | null = null;
  private isStarted = false;
  private retryAttempt = 0;

  getState(): PortalConnectionState {
    return this.state;
  }

  subscribeEvents(listener: EventListener): () => void {
    this.eventListeners.add(listener);
    return () => this.eventListeners.delete(listener);
  }

  subscribeState(listener: StateListener): () => void {
    this.stateListeners.add(listener);
    listener(this.state);
    return () => this.stateListeners.delete(listener);
  }

  subscribeManualRefresh(listener: ManualRefreshListener): () => void {
    this.manualRefreshListeners.add(listener);
    return () => this.manualRefreshListeners.delete(listener);
  }

  triggerManualRefresh(): void {
    this.manualRefreshListeners.forEach((fn) => {
      try {
        fn();
      } catch {
        // ignore listener error
      }
    });
  }

  start(): void {
    if (this.isStarted) return;
    this.isStarted = true;
    this.connect();
  }

  stop(): void {
    this.isStarted = false;
    this.retryAttempt = 0;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
    this.setState('OFFLINE');
  }

  private setState(next: PortalConnectionState): void {
    if (this.state === next) return;
    this.state = next;
    this.stateListeners.forEach((fn) => {
      try {
        fn(next);
      } catch {
        // ignore
      }
    });
  }

  private emitEvent(event: PortalRealtimeEvent): void {
    this.eventListeners.forEach((fn) => {
      try {
        fn(event);
      } catch {
        // ignore
      }
    });
  }

  private async tryRefreshAccessToken(): Promise<string | null> {
    const refreshToken = localStorage.getItem('refresh_token');
    if (!refreshToken) return null;
    try {
      const res = await axios.post(
        `${API_BASE_URL}/auth/refresh-token`,
        { refreshToken },
        { headers: { 'Content-Type': 'application/json' } }
      );
      const newAccess = res.data?.data?.accessToken;
      const newRefresh = res.data?.data?.refreshToken;
      if (newAccess) {
        localStorage.setItem('access_token', newAccess);
        if (newRefresh) {
          localStorage.setItem('refresh_token', newRefresh);
        }
        return newAccess;
      }
    } catch {
      // ignore refresh errors; Auth guard / apiClient handles logout if needed
    }
    return null;
  }

  private scheduleReconnect(): void {
    if (!this.isStarted) return;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
    }
    this.setState('RECONNECTING');
    const delayMs = Math.min(2000 * Math.pow(2, this.retryAttempt), 20000);
    this.retryAttempt += 1;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      if (this.isStarted) {
        this.connect();
      }
    }, delayMs);
  }

  private async connect(): Promise<void> {
    if (!this.isStarted) return;
    let token = localStorage.getItem('access_token');
    if (!token) {
      this.scheduleReconnect();
      return;
    }

    if (this.abortController) {
      this.abortController.abort();
    }
    const controller = new AbortController();
    this.abortController = controller;

    try {
      let response = await fetch(`${API_BASE_URL}/admin/events/stream`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'text/event-stream',
          'Cache-Control': 'no-cache',
        },
        signal: controller.signal,
      });

      if (response.status === 401) {
        const refreshed = await this.tryRefreshAccessToken();
        if (refreshed && this.isStarted && !controller.signal.aborted) {
          token = refreshed;
          response = await fetch(`${API_BASE_URL}/admin/events/stream`, {
            method: 'GET',
            headers: {
              Authorization: `Bearer ${token}`,
              Accept: 'text/event-stream',
              'Cache-Control': 'no-cache',
            },
            signal: controller.signal,
          });
        }
      }

      if (!response.ok || !response.body) {
        this.scheduleReconnect();
        return;
      }

      this.retryAttempt = 0;
      this.setState('LIVE');

      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';

      while (this.isStarted && !controller.signal.aborted) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        // SSE events are separated by blank lines (\n\n or \r\n\r\n)
        const parts = buffer.split(/\r?\n\r?\n/);
        buffer = parts.pop() || '';

        for (const frame of parts) {
          this.parseSseFrame(frame);
        }
      }

      if (this.isStarted && !controller.signal.aborted) {
        this.scheduleReconnect();
      }
    } catch (err: any) {
      if (err?.name === 'AbortError' || !this.isStarted) {
        return;
      }
      this.scheduleReconnect();
    }
  }

  private parseSseFrame(frame: string): void {
    const lines = frame.split(/\r?\n/);
    let eventName = 'message';
    const dataLines: string[] = [];

    for (const line of lines) {
      if (!line || line.startsWith(':')) continue;
      if (line.startsWith('event:')) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trim());
      }
    }

    if (dataLines.length === 0) return;
    const rawData = dataLines.join('\n');
    if (eventName === 'portal-update') {
      try {
        const parsed = JSON.parse(rawData) as PortalRealtimeEvent;
        if (parsed && parsed.domain) {
          this.emitEvent(parsed);
        }
      } catch {
        // ignore malformed json
      }
    }
  }
}

export const portalRealtime = new PortalRealtimeClient();
