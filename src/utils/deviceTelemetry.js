// Frontend security telemetry capture: phone/device model, OS/browser, GPS + reverse geocode

const pickBrand = (brands = []) => {
  if (!Array.isArray(brands) || brands.length === 0) return ""
  const preferred = brands.find(
    (b) => b?.brand && !/not[\s_-]*a[\s_-]*brand|chromium/i.test(b.brand)
  )
  const fallback = brands.find((b) => b?.brand && !/not[\s_-]*a[\s_-]*brand/i.test(b.brand))
  return (preferred || fallback || brands[0])?.brand || ""
}

export async function detectDeviceMetadata() {
  const ua = typeof navigator !== "undefined" ? navigator.userAgent || "" : ""
  let model = ""
  let platform = ""
  let platformVersion = ""
  let browser = ""

  try {
    if (typeof navigator !== "undefined" && navigator.userAgentData) {
      const uad = navigator.userAgentData
      platform = uad.platform || ""
      browser = pickBrand(uad.brands)
      if (typeof uad.getHighEntropyValues === "function") {
        const he = await uad
          .getHighEntropyValues(["model", "platform", "platformVersion", "fullVersionList"])
          .catch(() => null)
        if (he) {
          if (he.model && he.model !== "K") model = String(he.model).trim()
          if (he.platform) platform = String(he.platform).trim()
          if (he.platformVersion) platformVersion = String(he.platformVersion).trim()
          const hiBrowser = pickBrand(he.fullVersionList)
          if (hiBrowser) browser = hiBrowser
        }
      }
    }
  } catch {
    // ignore Client Hints fallback
  }

  if (!model) {
    if (/iPhone/i.test(ua)) {
      model = "Apple iPhone"
      if (!platform) platform = "iOS"
    } else if (/iPad/i.test(ua)) {
      model = "Apple iPad"
      if (!platform) platform = "iPadOS"
    } else {
      const androidMatch = ua.match(/Android\s*([\d.]+)?[^;)]*;\s*([^;)]+?)(?:\s+Build\/[^;)]*)?[;)]/i)
      if (androidMatch) {
        if (!platform) platform = androidMatch[1] ? `Android ${androidMatch[1]}` : "Android"
        const candidate = String(androidMatch[2] || "").trim()
        if (candidate && candidate !== "K" && !/^wv$/i.test(candidate)) {
          model = candidate
        }
      } else if (/Windows NT/i.test(ua)) {
        if (!platform) platform = "Windows"
        model = "Windows PC"
      } else if (/Macintosh|Mac OS X/i.test(ua)) {
        if (!platform) platform = "macOS"
        model = "Mac"
      } else if (/Linux/i.test(ua)) {
        if (!platform) platform = "Linux"
        model = "Linux PC"
      }
    }
  }

  if (!browser) {
    if (/Edg\//i.test(ua)) browser = "Edge"
    else if (/OPR\/|Opera/i.test(ua)) browser = "Opera"
    else if (/Chrome\//i.test(ua)) browser = "Chrome"
    else if (/Firefox\//i.test(ua)) browser = "Firefox"
    else if (/Safari\//i.test(ua)) browser = "Safari"
    else browser = "Browser"
  }

  const verMajor = platformVersion ? platformVersion.split(".")[0] : ""
  const platformDisplay =
    platform && verMajor && platform !== "Windows" && !platform.includes(verMajor)
      ? `${platform} ${verMajor}`
      : platform || "Unknown OS"

  const screen =
    typeof window !== "undefined" && window.screen
      ? `${window.screen.width}x${window.screen.height}`
      : ""

  const deviceModel = model || (platform ? `${platformDisplay} Device` : "Browser Device")
  const deviceLabel = `${deviceModel} (${platformDisplay} - ${browser})`

  return {
    deviceModel,
    phoneName: deviceModel,
    platform: platformDisplay,
    browser,
    screen,
    deviceLabel,
  }
}

async function reverseGeocodeCoords(lat, lng) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 2200)
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&zoom=14`,
      { signal: controller.signal, headers: { Accept: "application/json" } }
    )
    if (!res.ok) return ""
    const data = await res.json()
    const addr = data?.address || {}
    const place =
      addr.suburb ||
      addr.city ||
      addr.town ||
      addr.village ||
      addr.state_district ||
      addr.county ||
      ""
    const state = addr.state || ""
    const postcode = addr.postcode || ""
    const parts = [place, state].filter(Boolean)
    if (!parts.length) return ""
    return postcode ? `${parts.join(", ")} (${postcode})` : parts.join(", ")
  } catch {
    return ""
  } finally {
    clearTimeout(timer)
  }
}

export async function captureGpsLocation({ askPermission = true } = {}) {
  if (typeof navigator === "undefined" || !navigator.geolocation) {
    return {
      latitude: null,
      longitude: null,
      accuracy: null,
      locationLabel: "",
      mapUrl: "",
      permissionStatus: "unsupported",
    }
  }

  if (!askPermission && navigator.permissions?.query) {
    try {
      const perm = await navigator.permissions.query({ name: "geolocation" })
      if (perm.state !== "granted") {
        return {
          latitude: null,
          longitude: null,
          accuracy: null,
          locationLabel: "",
          mapUrl: "",
          permissionStatus: perm.state || "prompt",
        }
      }
    } catch {
      return {
        latitude: null,
        longitude: null,
        accuracy: null,
        locationLabel: "",
        mapUrl: "",
        permissionStatus: "prompt",
      }
    }
  } else if (!askPermission) {
    return {
      latitude: null,
      longitude: null,
      accuracy: null,
      locationLabel: "",
      mapUrl: "",
      permissionStatus: "prompt",
    }
  }

  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const latitude = Number(pos.coords.latitude.toFixed(6))
        const longitude = Number(pos.coords.longitude.toFixed(6))
        const accuracy = Number.isFinite(pos.coords.accuracy) ? Math.round(pos.coords.accuracy) : null
        const mapUrl = `https://maps.google.com/?q=${latitude},${longitude}`
        const cityName = await reverseGeocodeCoords(latitude, longitude)
        const locationLabel = cityName || `GPS ${latitude.toFixed(5)}, ${longitude.toFixed(5)}`
        resolve({
          latitude,
          longitude,
          accuracy,
          locationLabel,
          mapUrl,
          permissionStatus: "granted",
        })
      },
      (err) => {
        resolve({
          latitude: null,
          longitude: null,
          accuracy: null,
          locationLabel: "",
          mapUrl: "",
          permissionStatus: err?.code === 1 ? "denied" : "unavailable",
        })
      },
      { enableHighAccuracy: true, timeout: 7000, maximumAge: 60000 }
    )
  })
}

export async function collectSecurityTelemetry({ termsAccepted = false, askLocation = true } = {}) {
  const [device, gps] = await Promise.all([
    detectDeviceMetadata(),
    captureGpsLocation({ askPermission: askLocation }),
  ])

  return {
    ...device,
    ...gps,
    termsAccepted: Boolean(termsAccepted),
    termsAcceptedAt: termsAccepted ? new Date().toISOString() : null,
  }
}

export async function captureSilentLoginTelemetry() {
  return collectSecurityTelemetry({ termsAccepted: false, askLocation: false })
}
