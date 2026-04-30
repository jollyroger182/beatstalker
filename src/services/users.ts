import { eq } from 'drizzle-orm'
import { db } from '../db'
import { users, type NewUser, type User } from '../db/schema'

export async function getUserBySlackId(slackId: string) {
	return (await db.select().from(users).where(eq(users.slackId, slackId)))[0]
}

export async function getUserByLoginState(loginState: string) {
	return (await db.select().from(users).where(eq(users.loginState, loginState)))[0]
}

export async function createUser(user: NewUser) {
	return (await db.insert(users).values(user).returning())[0]!
}

export async function deleteUserBySlackId(slackId: string) {
	return (await db.delete(users).where(eq(users.slackId, slackId)).returning())[0]
}

export async function updateUserBySlackId(slackId: string, user: Partial<Omit<User, 'slackId'>>) {
	return (await db.update(users).set(user).where(eq(users.slackId, slackId)).returning())[0]
}
