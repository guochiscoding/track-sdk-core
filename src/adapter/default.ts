import type { EnvAdapter, JsonValue } from "../types"

const getMiniapp = (): any => {
  const globalAny = globalThis as any
  return globalAny?.wx || globalAny?.my || globalAny?.tt || globalAny?.swan
}

export const createDefaultAdapter = (): EnvAdapter => {
  const mp = getMiniapp()
  const globalAny = globalThis as any
  const now = () => Date.now()

  let networkType: string | undefined
  if (mp) {
    mp.getNetworkType?.({
      success: (res: any) => {
        networkType = res.networkType
      }
    })
    mp.onNetworkStatusChange?.((res: any) => {
      networkType = res.networkType
    })
  }

  const getRoute = () => {
    if (mp?.getCurrentPages) {
      const pages = mp.getCurrentPages()
      const last = pages?.[pages.length - 1]
      return last?.route || ""
    }
    const location = globalAny?.location
    return location?.pathname || ""
  }

  const getDevice = (): Record<string, JsonValue> => {
    if (mp?.getSystemInfoSync) {
      const info = mp.getSystemInfoSync()
      const accountInfo = mp.getAccountInfoSync?.()
      const launchOptions = mp.getLaunchOptionsSync?.()
      
      const system = info.system || ""
      const [osName, osVersion] = system.split(" ")

      // 通用字段映射
      const context: Record<string, JsonValue> = {
        app_version: accountInfo?.miniProgram?.version || info.version,
        app_env: accountInfo?.miniProgram?.envVersion, // release/trial/develop
        os_name: osName || info.platform,
        os_version: osVersion || info.system,
        device_model: info.model,
        device_manufacturer: info.brand,
        screen_width: info.screenWidth,
        screen_height: info.screenHeight,
        network_type: networkType,
        locale: info.language,
        // 保留原始详细信息以防丢失
        ...info
      }
      return context
    }
    const navigator = globalAny?.navigator
    if (!navigator) return {}
    
    // Simple Web mapping
    return {
      os_name: navigator.platform,
      locale: navigator.language,
      userAgent: navigator.userAgent,
      network_type: (navigator.connection as any)?.effectiveType,
      screen_width: globalAny?.screen?.width,
      screen_height: globalAny?.screen?.height
    }
  }

  const getContext = (): Record<string, JsonValue> => ({
    route: getRoute(),
    device: getDevice()
  })

  return { now, getRoute, getDevice, getContext }
}
