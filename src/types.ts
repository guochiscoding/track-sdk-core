export type JsonValue =
  | string
  | number
  | boolean
  | null
  | { [key: string]: JsonValue }
  | JsonValue[]

export type EventProps = Record<string, JsonValue>

export interface TrackEvent {
  id: string
  name: string
  time: number
  sessionId: string
  userId?: string
  anonymousId: string
  props?: EventProps
  context?: Record<string, JsonValue>
}

export interface TrackBatch {
  appId: string
  sentAt: number
  events: TrackEvent[]
}

export interface TransportResult {
  ok: boolean
  status?: number
  error?: string
}

export interface Transport {
  send: (payload: TrackBatch) => Promise<TransportResult>
}

export interface StorageProvider {
  getItem: (key: string) => Promise<string | null>
  setItem: (key: string, value: string) => Promise<void>
  removeItem: (key: string) => Promise<void>
}

export interface EnvAdapter {
  now?: () => number
  getRoute?: () => string
  getDevice?: () => Record<string, JsonValue>
  getContext?: () => Record<string, JsonValue>
}

export interface TrackerOptions {
  appId: string
  endpoint?: string
  transport?: Transport
  storage?: StorageProvider
  adapter?: EnvAdapter
  batchSize?: number
  flushInterval?: number
  sampleRate?: number
  debug?: boolean
  /** 全局上下文，会附加到所有事件的 context 中 */
  context?: Record<string, JsonValue>
}

export interface TrackerPlugin {
  name: string
  setup?: (tracker: Tracker) => void
  teardown?: () => void
  onTrack?: (event: TrackEvent) => void
}

export interface Tracker {
  track: (name: string, props?: EventProps) => void
  identify: (userId: string, traits?: EventProps) => void
  setUser: (traits: EventProps) => void
  flush: () => Promise<void>
  use: (plugin: TrackerPlugin) => void
  setOptOut: (value: boolean) => void
}
