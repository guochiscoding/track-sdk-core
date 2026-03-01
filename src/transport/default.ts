import type { Transport, TransportResult, TrackBatch } from "../types"

const isMiniapp = (): any => {
  const globalAny = globalThis as any
  return globalAny?.wx || globalAny?.my || globalAny?.tt || globalAny?.swan
}

const miniappTransport = (endpoint: string): Transport => {
  const mp = isMiniapp()
  return {
    send: (payload: TrackBatch) =>
      new Promise<TransportResult>((resolve) => {
        if (!mp?.request) {
          resolve({ ok: false, error: "miniapp request not available" })
          return
        }
        mp.request({
          url: endpoint,
          method: "POST",
          data: payload,
          header: { "content-type": "application/json" },
          success: (res: any) => {
            const status = res?.statusCode ?? 0
            resolve({ ok: status >= 200 && status < 300, status })
          },
          fail: (err: any) => {
            resolve({ ok: false, error: err?.errMsg || "request failed" })
          }
        })
      })
  }
}

const fetchTransport = (endpoint: string): Transport => {
  return {
    send: async (payload: TrackBatch) => {
      const globalAny = globalThis as any
      const fetchFn = globalAny?.fetch
      if (!fetchFn) {
        return { ok: false, error: "fetch not available" }
      }
      try {
        const res = await fetchFn(endpoint, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload)
        })
        return { ok: res.ok, status: res.status }
      } catch (error: any) {
        return { ok: false, error: error?.message || "fetch failed" }
      }
    }
  }
}

export const createDefaultTransport = (endpoint: string): Transport => {
  if (!endpoint) {
    return {
      send: async () => ({ ok: false, error: "endpoint is required" })
    }
  }
  return isMiniapp() ? miniappTransport(endpoint) : fetchTransport(endpoint)
}
