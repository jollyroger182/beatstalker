import { index, pgTable, text } from 'drizzle-orm/pg-core'

export const users = pgTable(
	'users',
	{
		slackId: text('slack_id').primaryKey(),
		beatleaderId: text('beatleader_id'),
		channel: text('channel'),
	},
	(table) => [index().on(table.beatleaderId), index().on(table.channel)],
)
