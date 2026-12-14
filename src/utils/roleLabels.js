/**
 * roleLabels.js
 *
 * DB value   → Display label
 * distributor → Distributor
 * seller      → Seller
 * user        → User
 * admin       → Admin
 */

export const ROLE_LABELS = {
  admin:       "Admin",
  semi_admin:  "Semi-Admin",
  vendor:      "Vendor",
  distributor: "Distributor",
  super_ds:    "Super DS",
  digital_marketing: "Digital Marketing",
  seller:      "Direct Seller (DS)",
  user:        "User",
}

/** Single role ka label → "Distributor", "Super DS", "Direct Seller (DS)", "User", "Admin" */
export const getRoleLabel = (role) =>
  ROLE_LABELS[role] || role || "Unknown"

/** Plural label → "Distributors", "Super DS Members", "Direct Sellers (DS)", "Users", "Admins" */
export const getRoleLabelPlural = (role) => {
  const map = {
    admin:       "Admins",
    semi_admin:  "Semi-Admins",
    vendor:      "Vendors",
    distributor: "Distributors",
    super_ds:    "Super DS Members",
    digital_marketing: "Digital Marketing Team",
    seller:      "Direct Sellers (DS)",
    user:        "Users",
  }
  return map[role] || role || "Unknown"
}

export const summarizeNetworkTree = (payload) => {
  const flat = []
  const seen = new Set()
  const walk = (nodes = []) => {
    for (const n of nodes) {
      const id = n?._id || n?.id
      const key = id ? String(id) : null
      if (key && seen.has(key)) continue
      if (key) seen.add(key)
      flat.push(n)
      if (n?.children?.length) walk(n.children)
    }
  }
  walk(Array.isArray(payload) ? payload : (payload?.tree || []))
  walk(payload?.dmTrees || [])
  walk(payload?.vendorTrees || [])
  const superDs = flat.filter(u => u.role === "super_ds").length
  return {
    flat,
    distributors: flat.filter(u => u.role === "distributor").length,
    sellers: flat.filter(u => u.role === "seller").length + superDs,
    superDs,
    users: flat.filter(u => u.role === "user").length,
    vendors: flat.filter(u => u.role === "vendor").length,
    digitalMarketing: flat.filter(u => u.role === "digital_marketing").length,
    semiAdmins: flat.filter(u => u.role === "semi_admin").length,
  }
}
