import type { StorageProvider } from "../types"
import { MemoryStorage } from "./memory"

const getMiniappStorage = (): StorageProvider | null => {
  const globalAny = globalThis as any
  const mp = globalAny?.wx || globalAny?.my || globalAny?.tt || globalAny?.swan
  if (!mp?.getStorageSync || !mp?.setStorageSync) return null
  return {
    async getItem(key: string) {
      const value = mp.getStorageSync(key)
      if (typeof value === "undefined" || value === null || value === "") {
        return null
      }
      return String(value)
    },
    async setItem(key: string, value: string) {
      mp.setStorageSync(key, value)
    },
    async removeItem(key: string) {
      mp.removeStorageSync?.(key)
    }
  }
}

const getWebStorage = (): StorageProvider | null => {
  const globalAny = globalThis as any
  const storage = globalAny?.localStorage
  if (!storage) return null
  return {
    async getItem(key: string) {
      return storage.getItem(key)
    },
    async setItem(key: string, value: string) {
      storage.setItem(key, value)
    },
    async removeItem(key: string) {
      storage.removeItem(key)
    }
  }
}

export const createDefaultStorage = (): StorageProvider => {
  return getMiniappStorage() ?? getWebStorage() ?? new MemoryStorage()
}
