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
