export const ROLES = [
  "super_admin",
  "admin",
  "sales_manager",
  "content_manager",
  "viewer",
] as const;

export type Role = (typeof ROLES)[number];

export const PERMISSIONS = [
  "dashboard:view",
  "projects:read",
  "projects:write",
  "projects:publish",
  "projects:archive",
  "projects:delete",
  "units:read",
  "units:write",
  "sales:read",
  "sales:write",
  "payments:read",
  "payments:write",
  "financial:reverse",
  "media:read",
  "media:write",
  "media:delete",
  "content:read",
  "content:write",
  "content:publish",
  "inquiries:read",
  "inquiries:write",
  "inquiries:assign",
  "reports:view",
  "reports:export",
  "users:read",
  "users:manage",
  "settings:read",
  "settings:write",
  "audit:read",
  "profile:write",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

const all = [...PERMISSIONS];

const rolePermissions: Record<string, readonly Permission[]> = {
  super_admin: all,
  admin: [
    "dashboard:view",
    "projects:read",
    "projects:write",
    "projects:publish",
    "projects:archive",
    "units:read",
    "units:write",
    "sales:read",
    "sales:write",
    "payments:read",
    "payments:write",
    "financial:reverse",
    "media:read",
    "media:write",
    "media:delete",
    "content:read",
    "content:write",
    "content:publish",
    "inquiries:read",
    "inquiries:write",
    "inquiries:assign",
    "reports:view",
    "reports:export",
    "settings:read",
    "settings:write",
    "audit:read",
    "profile:write",
  ],
  sales_manager: [
    "dashboard:view",
    "projects:read",
    "units:read",
    "units:write",
    "sales:read",
    "sales:write",
    "payments:read",
    "payments:write",
    "inquiries:read",
    "inquiries:write",
    "inquiries:assign",
    "reports:view",
    "reports:export",
    "profile:write",
  ],
  content_manager: [
    "dashboard:view",
    "projects:read",
    "media:read",
    "media:write",
    "media:delete",
    "content:read",
    "content:write",
    "content:publish",
    "profile:write",
  ],
  viewer: ["reports:view", "profile:write"],
  // Legacy role created by the Phase 01 bootstrap command.
  administrator: [
    "dashboard:view",
    "projects:read",
    "projects:write",
    "projects:publish",
    "projects:archive",
    "units:read",
    "units:write",
    "sales:read",
    "sales:write",
    "payments:read",
    "payments:write",
    "financial:reverse",
    "media:read",
    "media:write",
    "media:delete",
    "content:read",
    "content:write",
    "content:publish",
    "inquiries:read",
    "inquiries:write",
    "inquiries:assign",
    "reports:view",
    "reports:export",
    "settings:read",
    "settings:write",
    "audit:read",
    "profile:write",
  ],
};

export function normalizeRole(role: string): Role | "administrator" {
  if (role === "admin") return "admin";
  if ((ROLES as readonly string[]).includes(role)) return role as Role;
  if (role === "administrator") return "administrator";
  return "viewer";
}

export function hasPermission(role: string, permission: Permission): boolean {
  return rolePermissions[normalizeRole(role)]?.includes(permission) ?? false;
}

export function isKnownRole(role: string): boolean {
  return role === "administrator" || (ROLES as readonly string[]).includes(role);
}

export function canAccessAdmin(role: string): boolean {
  return hasPermission(role, "dashboard:view") || hasPermission(role, "reports:view");
}