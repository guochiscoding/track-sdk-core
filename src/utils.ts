export const createId = (): string => {
  const globalAny = globalThis as any
  const cryptoObj = globalAny?.crypto
  if (cryptoObj?.randomUUID) {
    return cryptoObj.randomUUID()
  }
  const rand = () => Math.floor(Math.random() * 1e16).toString(16)
  return `${rand()}${rand()}`
}

export const toJson = (value: unknown): string => JSON.stringify(value)

export const fromJson = <T>(value: string | null, fallback: T): T => {
  if (!value) return fallback
  try {
    return JSON.parse(value) as T
  } catch {
    return fallback
  }
}

export const clampSampleRate = (value?: number): number => {
  if (typeof value !== "number") return 1
  if (value <= 0) return 0
  if (value >= 1) return 1
  return value
}
