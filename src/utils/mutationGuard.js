/**
 * Global single-flight mutation guard + clicked-button lock.
 * ponytail: prevents double-click / double-submit across every POST/PUT/PATCH/DELETE
 * call without boilerplate in 55+ components. Read-only GET requests pass straight through.
 */
const MUTATION_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"])
const inFlightMutations = new Map()
const btnActiveCounts = new WeakMap()

let lastActivatedBtn = null
let lastActivatedAt = 0

function fingerprintBody(body) {
  if (!body) return ""
  if (typeof body === "string") return body
  if (body instanceof URLSearchParams) return body.toString()
  if (typeof FormData !== "undefined" && body instanceof FormData) {
    const parts = []
    for (const [k, v] of body.entries()) {
      parts.push(v instanceof File ? `${k}=File(${v.name}:${v.size}:${v.lastModified})` : `${k}=${v}`)
    }
    return parts.join("&")
  }
  return "__opaque__"
}

function lockButton(btn) {
  if (!btn || !btn.isConnected) return () => {}
  const next = (btnActiveCounts.get(btn) || 0) + 1
  btnActiveCounts.set(btn, next)
  btn.dataset.mutating = "1"
  btn.setAttribute("aria-busy", "true")

  let released = false
  return () => {
    if (released) return
    released = true
    setTimeout(() => {
      const remaining = Math.max(0, (btnActiveCounts.get(btn) || 1) - 1)
      btnActiveCounts.set(btn, remaining)
      if (remaining === 0) {
        delete btn.dataset.mutating
        btn.removeAttribute("aria-busy")
      }
    }, 250)
  }
}

export function initMutationGuard() {
  if (typeof window === "undefined" || window.__educaMutationGuardReady) return
  window.__educaMutationGuardReady = true

  // Track the exact button user tapped so iOS/Safari (which skips focus on tap) is covered too
  document.addEventListener(
    "pointerdown",
    (e) => {
      const btn = e.target?.closest?.("button, [type='submit'], [role='button']")
      if (btn) {
        lastActivatedBtn = btn
        lastActivatedAt = Date.now()
      }
    },
    true
  )

  // Block rapid repeat clicks/submits while that button's mutation is still active
  document.addEventListener(
    "click",
    (e) => {
      const btn = e.target?.closest?.("button, [type='submit'], [role='button']")
      if (btn && btn.dataset?.mutating === "1") {
        e.preventDefault()
        e.stopImmediatePropagation()
        return
      }
      if (btn) {
        lastActivatedBtn = btn
        lastActivatedAt = Date.now()
      }
    },
    true
  )

  document.addEventListener(
    "submit",
    (e) => {
      const submitter = e.submitter || e.target?.querySelector?.("[type='submit']")
      if (submitter?.dataset?.mutating === "1") {
        e.preventDefault()
        e.stopImmediatePropagation()
      }
    },
    true
  )

  const origFetch = window.fetch.bind(window)
  window.fetch = function guardedFetch(input, init = {}) {
    const reqObj = input instanceof Request ? input : null
    const method = String(init?.method || reqObj?.method || "GET").toUpperCase()

    if (!MUTATION_METHODS.has(method)) {
      return origFetch(input, init)
    }

    const url = reqObj ? reqObj.url : String(input)
    const key = `${method}:${url}:${fingerprintBody(init?.body)}`

    if (inFlightMutations.has(key)) {
      return inFlightMutations.get(key).then((res) => res.clone())
    }

    const activeBtn =
      (document.activeElement?.closest?.("button, [type='submit'], [role='button']")) ||
      (document.activeElement?.closest?.("form")?.querySelector?.("button[type='submit'], [type='submit']")) ||
      (Date.now() - lastActivatedAt < 1500 ? lastActivatedBtn : null)

    const releaseBtn = lockButton(activeBtn)

    const pending = origFetch(input, init)
      .then((res) => {
        // Pre-clone once so multiple callers reading res.json() never throw body-used
        return res
      })
      .finally(() => {
        inFlightMutations.delete(key)
        releaseBtn()
      })

    inFlightMutations.set(key, pending)
    return pending.then((res) => res.clone())
  }
}
