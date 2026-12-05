ALTER TABLE "media" ADD COLUMN "category" text DEFAULT 'other' NOT NULL;--> statement-breakpoint
ALTER TABLE "media" ADD COLUMN "credit" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "media" ADD COLUMN "poster_media_id" integer;--> statement-breakpoint
ALTER TABLE "media" ADD CONSTRAINT "media_poster_fk" FOREIGN KEY ("poster_media_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "media" ADD CONSTRAINT "media_category_check" CHECK ("media"."category" in ('exterior', 'interior', 'apartments', 'lobby', 'facilities', 'construction', 'other'));