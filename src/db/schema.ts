import { index, integer, pgTable, text } from 'drizzle-orm/pg-core'

export const users = pgTable(
	'users',
	{
		slackId: text('slack_id').primaryKey(),
		beatleaderId: text('beatleader_id'),
		lastScoreId: integer('last_score_id'),
		channel: text('channel'),
		loginState: text('login_state'),
	},
	(table) => [
		index().on(table.beatleaderId),
		index().on(table.channel),
		index().on(table.loginState),
	],
)

export type User = typeof users.$inferSelect
export type NewUser = typeof users.$inferInsert
