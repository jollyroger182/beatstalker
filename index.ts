import { App, SlackWebAPIPlatformError } from 'slack.ts'
import {
	createUser,
	deleteUserBySlackId,
	getUserByLoginState,
	getUserBySlackId,
	updateUserBySlackId,
} from './src/services/users'

const { SLACK_BOT_TOKEN, SLACK_SIGNING_SECRET, BL_CLIENT_ID, BL_CLIENT_SECRET, EXTERNAL_URL } =
	process.env
const PORT = process.env.PORT || '8000'
const BL_REDIRECT_URI = process.env.BL_REDIRECT_URI || `${EXTERNAL_URL}/api/beatleader/callback`

const app = new App({
	token: SLACK_BOT_TOKEN,
	receiver: { type: 'fetch', signingSecret: SLACK_SIGNING_SECRET },
})

app.on('/dev-beatstalker', (event) => app.emit('/beatstalker', event))

app.on('/beatstalker', async (event) => {
	try {
		await event.channel.join()
	} catch (err) {
		if (err instanceof SlackWebAPIPlatformError) {
			if (err.error === 'channel_not_found') {
				return event.respond.message({
					text: 'This is a private channel. Please invite me to this channel, then try again!',
					ephemeral: true,
				})
			} else if (err.error !== 'method_not_supported_for_channel_type') {
				console.error('failed to join channel', err)
				return event.respond.message({
					text: 'Failed to join this channel. Perhaps try inviting me to it?',
					ephemeral: true,
				})
			}
		} else {
			throw err
		}
	}

	const user = await getUserBySlackId(event.user_id)
	if (user) {
		if (!user.beatleaderId) {
			await deleteUserBySlackId(event.user_id)
		} else {
			await updateUserBySlackId(event.user_id, { channel: event.channel_id })
			return event.respond.message(
				`<@${event.user_id}> has set up BeatLeader stalking in this channel! A message will be posted for each new play uploaded to BeatLeader.`,
			)
		}
	}

	const state = crypto.randomUUID()
	await createUser({ slackId: event.user_id, loginState: state })

	const url = new URL(
		`https://api.beatleader.com/oauth2/authorize?scope=profile&response_type=code`,
	)
	url.searchParams.set('client_id', BL_CLIENT_ID)
	url.searchParams.set('redirect_uri', BL_REDIRECT_URI)
	url.searchParams.set('state', state)

	await event.respond.message({
		text: `Please visit <${url}|this link> to connect your BeatLeader account.`,
		ephemeral: true,
	})
})

Bun.serve({
	port: PORT,
	routes: {
		'/api/slack': async (req) => app.receiver.fetch(req),
		'/api/beatleader/callback': async (req) => {
			const url = new URL(req.url)
			const code = url.searchParams.get('code')
			const state = url.searchParams.get('state')
			if (!code) return Response.json({ error: 'no_code_provided' }, 400)
			if (!state) return Response.json({ error: 'no_state_provided' }, 400)

			const user = await getUserByLoginState(state)
			if (!user) return Response.json({ error: 'invalid_state' }, 400)

			const resp = await fetch('https://api.beatleader.com/oauth2/token', {
				method: 'POST',
				headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
				body: `grant_type=authorization_code&code=${encodeURIComponent(code)}&redirect_uri=${encodeURIComponent(BL_REDIRECT_URI)}&client_id=${encodeURIComponent(BL_CLIENT_ID)}&client_secret=${encodeURIComponent(BL_CLIENT_SECRET)}`,
			}).then((r) => r.json() as Promise<{ error?: string; access_token: string }>)
			if (resp.error) {
				return Response.json({ error: 'upstream_error', details: resp })
			}

			const token: string = resp.access_token
			const idResp = await fetch('https://api.beatleader.com/oauth2/identity', {
				headers: { Authorization: `Bearer ${token}` },
			}).then((r) => r.json() as Promise<{ id: string }>)
			const beatleaderId = idResp.id
			if (!beatleaderId) return Response.json({ error: 'cannot_fetch_id' }, 500)

			await updateUserBySlackId(user.slackId, { beatleaderId, loginState: null })

			return new Response(
				'You have successfully authorized your BeatLeader account! Please use the /beatstalker command again to set up tracking!',
			)
		},
	},
})

console.log('server started on port', PORT)
