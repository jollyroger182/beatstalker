import { eq } from 'drizzle-orm'
import { db } from '../db'
import { users } from '../db/schema'

export async function getUserBySlackId(slackId: string) {
	return (await db.select().from(users).where(eq(users.slackId, slackId)))[0]
}
