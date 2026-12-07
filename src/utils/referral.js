const SESSION_REF_KEY = "educa_active_ref"
const LEGACY_LOCAL_REF_KEY = "educa_store_consultant"

export function captureReferralFromUrl() {
  try {
    localStorage.removeItem(LEGACY_LOCAL_REF_KEY)
    const params = new URLSearchParams(window.location.search)
    const refCode = (params.get("storeRef") || params.get("ref") || "").trim()
    if (refCode) {
      sessionStorage.setItem(SESSION_REF_KEY, refCode)
      return refCode
    }
    return sessionStorage.getItem(SESSION_REF_KEY) || ""
  } catch {
    return ""
  }
}

export function getActiveReferralCode() {
  try {
    const params = new URLSearchParams(window.location.search)
    const urlRef = (params.get("storeRef") || params.get("ref") || "").trim()
    if (urlRef) {
      sessionStorage.setItem(SESSION_REF_KEY, urlRef)
      return urlRef
    }
    return (sessionStorage.getItem(SESSION_REF_KEY) || "").trim()
  } catch {
    return ""
  }
}

export function clearActiveReferralCode() {
  try {
    sessionStorage.removeItem(SESSION_REF_KEY)
    localStorage.removeItem(LEGACY_LOCAL_REF_KEY)
  } catch {}
}

export function buildSignupReferralLink(refName) {
  const origin = typeof window !== "undefined" ? window.location.origin : ""
  if (!refName) return `${origin}/?page=signup`
  return `${origin}/?ref=${encodeURIComponent(refName)}&page=signup`
}
