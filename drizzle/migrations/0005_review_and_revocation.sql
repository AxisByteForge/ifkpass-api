ALTER TABLE "users" ADD COLUMN "reviewed_by" uuid;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "reviewed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "rejection_category" varchar(50);--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "rejection_note" varchar(500);--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "resubmitted_at" timestamp with time zone;