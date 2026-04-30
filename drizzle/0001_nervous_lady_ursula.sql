ALTER TABLE "users" ADD COLUMN "login_state" text;--> statement-breakpoint
CREATE INDEX "users_login_state_index" ON "users" USING btree ("login_state");