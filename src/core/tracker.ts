import type {
  EnvAdapter,
  EventProps,
  TrackBatch,
  Tracker,
  TrackerOptions,
  TrackerPlugin,
  TrackEvent,
  JsonValue
} from "../types"
import { createDefaultAdapter } from "../adapter/default"
import { createDefaultStorage } from "../storage/default"
import { createDefaultTransport } from "../transport/default"
import { clampSampleRate, createId, fromJson, toJson } from "../utils"

export class TrackerImpl implements Tracker {
  private readonly appId: string
  private readonly batchSize: number
  private readonly sampleRate: number
  private readonly adapter: EnvAdapter
  private readonly storageKeyQueue: string
  private readonly storageKeyAnon: string
  private readonly transport
  private readonly storage
  private readonly plugins: TrackerPlugin[] = []
  private readonly globalContext: Record<string, JsonValue>
  private queue: TrackEvent[] = []
  private userId?: string
  private anonymousId: string
  private sessionId: string
  private flushTimer?: ReturnType<typeof setInterval>
  private flushing?: Promise<void>
  private optOut = false

  constructor(options: TrackerOptions) {
    this.appId = options.appId
    this.batchSize = options.batchSize ?? 20
    this.sampleRate = clampSampleRate(options.sampleRate)
    this.adapter = options.adapter ?? createDefaultAdapter()
    this.storage = options.storage ?? createDefaultStorage()
    this.transport =
      options.transport ?? createDefaultTransport(options.endpoint || "")
    this.storageKeyQueue = `${this.appId}::queue`
    this.storageKeyAnon = `${this.appId}::anon`
    this.sessionId = createId()
    this.anonymousId = createId()
    this.globalContext = options.context || {}
  }

  async init(): Promise<void> {
    const storedAnon = await this.storage.getItem(this.storageKeyAnon)
    if (storedAnon) {
      this.anonymousId = storedAnon
    } else {
      await this.storage.setItem(this.storageKeyAnon, this.anonymousId)
    }
    const storedQueue = await this.storage.getItem(this.storageKeyQueue)
    this.queue = fromJson<TrackEvent[]>(storedQueue, [])
  }

  track(name: string, props?: EventProps): void {
    if (!name || this.optOut) return
    if (this.sampleRate <= 0 || Math.random() > this.sampleRate) return
    const now = this.adapter.now ? this.adapter.now() : Date.now()
    const context = {
      ...(this.adapter.getContext ? this.adapter.getContext() : {}),
      ...this.globalContext
    }
    const event: TrackEvent = {
      id: createId(),
      name,
      time: now,
      sessionId: this.sessionId,
      userId: this.userId,
      anonymousId: this.anonymousId,
      props,
      context
    }
    this.queue.push(event)
    this.persistQueue()
    this.plugins.forEach((plugin) => plugin.onTrack?.(event))
    if (this.queue.length >= this.batchSize) {
      void this.flush()
    }
  }

  identify(userId: string, traits?: EventProps): void {
    this.userId = userId
    if (traits) {
      this.setUser(traits)
    }
  }

  setUser(traits: EventProps): void {
    this.track("_user_profile", traits)
  }

  async flush(): Promise<void> {
    if (this.flushing) return this.flushing
    if (!this.queue.length || this.optOut) return
    const batch: TrackBatch = {
      appId: this.appId,
      sentAt: this.adapter.now ? this.adapter.now() : Date.now(),
      events: [...this.queue]
    }
    this.flushing = this.transport.send(batch).then((result) => {
      if (result.ok) {
        this.queue = []
        this.persistQueue()
      }
      this.flushing = undefined
    })
    return this.flushing
  }

  use(plugin: TrackerPlugin): void {
    if (this.plugins.find((p) => p.name === plugin.name)) return
    this.plugins.push(plugin)
    plugin.setup?.(this)
  }

  setOptOut(value: boolean): void {
    this.optOut = value
  }

  startAutoFlush(interval: number): void {
    if (this.flushTimer) clearInterval(this.flushTimer)
    if (interval <= 0) return
    this.flushTimer = setInterval(() => {
      void this.flush()
    }, interval)
  }

  private persistQueue(): void {
    void this.storage.setItem(this.storageKeyQueue, toJson(this.queue))
  }
}

export const createTracker = async (
  options: TrackerOptions
): Promise<Tracker> => {
  const tracker = new TrackerImpl(options)
  await tracker.init()
  if (options.flushInterval) {
    tracker.startAutoFlush(options.flushInterval)
  }
  return tracker
}
