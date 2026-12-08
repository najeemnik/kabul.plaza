CREATE TABLE "inquiry_notes" (
	"id" serial PRIMARY KEY NOT NULL,
	"source_type" text NOT NULL,
	"source_id" integer NOT NULL,
	"note" text NOT NULL,
	"actor_user_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "media" (
	"id" serial PRIMARY KEY NOT NULL,
	"project_id" integer,
	"kind" text DEFAULT 'image' NOT NULL,
	"source" text DEFAULT 'upload' NOT NULL,
	"url" text NOT NULL,
	"storage_path" text,
	"thumbnail_url" text,
	"original_name" text,
	"mime_type" text,
	"size_bytes" integer,
	"width" integer,
	"height" integer,
	"alt" jsonb DEFAULT '{"fa":"","en":"","ps":""}'::jsonb NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_cover" boolean DEFAULT false NOT NULL,
	"created_by" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "projects" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" text NOT NULL,
	"slug" text NOT NULL,
	"name" jsonb NOT NULL,
	"address" jsonb NOT NULL,
	"description" jsonb NOT NULL,
	"tagline" jsonb DEFAULT '{"fa":"","en":"","ps":""}'::jsonb NOT NULL,
	"deed" jsonb DEFAULT '{"fa":"","en":"","ps":""}'::jsonb NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"price_per_sqm" integer DEFAULT 0 NOT NULL,
	"completion" integer DEFAULT 0 NOT NULL,
	"floors" integer DEFAULT 1 NOT NULL,
	"basement_floors" integer DEFAULT 0 NOT NULL,
	"start_date" text,
	"end_date" text,
	"latitude" double precision,
	"longitude" double precision,
	"location_verified" boolean DEFAULT false NOT NULL,
	"map_x" integer DEFAULT 50 NOT NULL,
	"map_y" integer DEFAULT 50 NOT NULL,
	"sun_facing" boolean DEFAULT true NOT NULL,
	"sold_out_floors" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"video_urls" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"published" boolean DEFAULT true NOT NULL,
	"archived_at" timestamp with time zone,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "site_content" (
	"key" text NOT NULL,
	"locale" text NOT NULL,
	"value" jsonb NOT NULL,
	"published" boolean DEFAULT true NOT NULL,
	"updated_by" integer,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "site_content_key_locale_pk" PRIMARY KEY("key","locale")
);
--> statement-breakpoint
CREATE TABLE "site_settings" (
	"key" text PRIMARY KEY NOT NULL,
	"value" jsonb NOT NULL,
	"updated_by" integer,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "units" (
	"id" serial PRIMARY KEY NOT NULL,
	"project_id" integer NOT NULL,
	"code" text NOT NULL,
	"floor" integer DEFAULT 1 NOT NULL,
	"area_sqm" integer DEFAULT 120 NOT NULL,
	"price_per_sqm" integer,
	"bedrooms" integer,
	"status" text DEFAULT 'available' NOT NULL,
	"sale_price" integer,
	"notes" text,
	"sold_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "admin_users" ALTER COLUMN "role" SET DEFAULT 'viewer';--> statement-breakpoint
ALTER TABLE "admin_users" ADD COLUMN "name" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "admin_users" ADD COLUMN "active" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "land_registrations" ADD COLUMN "status" text DEFAULT 'new' NOT NULL;--> statement-breakpoint
ALTER TABLE "land_registrations" ADD COLUMN "project_id" integer;--> statement-breakpoint
ALTER TABLE "land_registrations" ADD COLUMN "assigned_to" integer;--> statement-breakpoint
ALTER TABLE "land_registrations" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "portal_requests" ADD COLUMN "status" text DEFAULT 'new' NOT NULL;--> statement-breakpoint
ALTER TABLE "portal_requests" ADD COLUMN "project_id" integer;--> statement-breakpoint
ALTER TABLE "portal_requests" ADD COLUMN "assigned_to" integer;--> statement-breakpoint
ALTER TABLE "portal_requests" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "inquiry_notes" ADD CONSTRAINT "inquiry_notes_actor_user_id_admin_users_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."admin_users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "media" ADD CONSTRAINT "media_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "media" ADD CONSTRAINT "media_created_by_admin_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."admin_users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "site_content" ADD CONSTRAINT "site_content_updated_by_admin_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."admin_users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "site_settings" ADD CONSTRAINT "site_settings_updated_by_admin_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."admin_users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "units" ADD CONSTRAINT "units_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_inquiry_notes_source" ON "inquiry_notes" USING btree ("source_type","source_id");--> statement-breakpoint
CREATE INDEX "idx_inquiry_notes_created" ON "inquiry_notes" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "idx_media_project" ON "media" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_media_kind" ON "media" USING btree ("kind");--> statement-breakpoint
CREATE INDEX "idx_media_sort" ON "media" USING btree ("sort_order");--> statement-breakpoint
CREATE INDEX "idx_media_cover" ON "media" USING btree ("project_id","is_cover");--> statement-breakpoint
CREATE UNIQUE INDEX "projects_code_unique" ON "projects" USING btree ("code");--> statement-breakpoint
CREATE UNIQUE INDEX "projects_slug_unique" ON "projects" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "idx_projects_status" ON "projects" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_projects_published" ON "projects" USING btree ("published");--> statement-breakpoint
CREATE INDEX "idx_projects_archived" ON "projects" USING btree ("archived_at");--> statement-breakpoint
CREATE UNIQUE INDEX "units_project_code_unique" ON "units" USING btree ("project_id","code");--> statement-breakpoint
CREATE INDEX "idx_units_project" ON "units" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_units_status" ON "units" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_units_sold_at" ON "units" USING btree ("sold_at");--> statement-breakpoint
ALTER TABLE "land_registrations" ADD CONSTRAINT "land_registrations_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "land_registrations" ADD CONSTRAINT "land_registrations_assigned_to_admin_users_id_fk" FOREIGN KEY ("assigned_to") REFERENCES "public"."admin_users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "portal_requests" ADD CONSTRAINT "portal_requests_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "portal_requests" ADD CONSTRAINT "portal_requests_assigned_to_admin_users_id_fk" FOREIGN KEY ("assigned_to") REFERENCES "public"."admin_users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_land_status" ON "land_registrations" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_land_assigned" ON "land_registrations" USING btree ("assigned_to");--> statement-breakpoint
CREATE INDEX "idx_land_project" ON "land_registrations" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_portal_status" ON "portal_requests" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_portal_assigned" ON "portal_requests" USING btree ("assigned_to");--> statement-breakpoint
CREATE INDEX "idx_portal_project" ON "portal_requests" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_portal_type" ON "portal_requests" USING btree ("request_type");