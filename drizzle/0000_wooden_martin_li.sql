CREATE TABLE "users" (
	"slack_id" text PRIMARY KEY NOT NULL,
	"beatleader_id" text,
	"channel" text
);
--> statement-breakpoint
CREATE INDEX "users_beatleader_id_index" ON "users" USING btree ("beatleader_id");--> statement-breakpoint
CREATE INDEX "users_channel_index" ON "users" USING btree ("channel");