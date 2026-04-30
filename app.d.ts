declare module 'bun' {
	interface Env {
		SLACK_BOT_TOKEN: string
		SLACK_SIGNING_SECRET: string

		BL_CLIENT_ID: string
		BL_CLIENT_SECRET: string

		DATABASE_URL: string

		EXTERNAL_URL: string
	}
}

export {}
