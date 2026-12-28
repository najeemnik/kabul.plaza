ALTER TABLE "units" ALTER COLUMN "sale_price" SET DATA TYPE bigint;--> statement-breakpoint
-- Phase 01 only had one unrestricted administrative role named `admin`.
-- Preserve that access by promoting those existing operators to Super Admin.
-- New, deliberately restricted administrator accounts are created afterwards
-- through the RBAC staff module and are not affected by this one-time upgrade.
UPDATE "admin_users"
SET "role" = 'super_admin', "updated_at" = now()
WHERE "role" IN ('admin', 'administrator');
