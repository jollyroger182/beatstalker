import {
	actions,
	App,
	blocks,
	button,
	card,
	carousel,
	image,
	plain,
	section,
	SlackWebAPIPlatformError,
	text,
} from 'slack.ts'
import type { PlayerScores } from './src/beatleader'
import {
	createUser,
	deleteUserBySlackId,
	getUserByLoginState,
	getUserBySlackId,
	listUsersWithChannel,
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
		} else if (event.channel_id === user.channel) {
			return event.respond.message({
				blocks: blocks(
					section(
						'You are already receiving scores in this channel. Would you like to turn off score posts?',
					),
					actions(button('Yes, turn off').style('danger').id('turn_off')),
				),
				ephemeral: true,
			})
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

app.on('action:button.turn_off', async (action) => {
	const user = await getUserBySlackId(action.event.user.id)
	if (user) {
		await updateUserBySlackId(user.slackId, { channel: null })
		await action.respond.message({
			text: 'You have unsubscribed from BeatLeader scores. To subscribe again, run `/beatstalker` in any channel.',
			ephemeral: true,
		})
	}
})

async function checkBeatleader() {
	const users = await listUsersWithChannel()

	await Promise.allSettled(
		users.map(async (u) => {
			// console.debug(`checking for user ${u.slackId} (${u.beatleaderId}) at ${new Date()}`)

			const resp = await fetch(
				`https://api.beatleader.com/player/${u.beatleaderId}/scores?sortBy=date&order=desc&count=10`,
			).then((r) => r.json() as Promise<PlayerScores>)

			const newScores = resp.data.filter((s) => s.id > (u.lastScoreId || 0))
			if (newScores.length) {
				await updateUserBySlackId(u.slackId, { lastScoreId: newScores[0]!.id })

				// a single score is sent as a plain card, so Slack doesn't draw carousel arrows
				const cards = newScores.map((s) =>
					card()
						.title(
							plain(
								`${s.leaderboard.song.name}${s.leaderboard.song.subName ? ` (${s.leaderboard.song.subName})` : ''}`,
							),
						)
						.subtitle(plain(`${s.leaderboard.song.author} | ${s.leaderboard.song.mapper}`))
						.hero(
							image(`cover image for ${s.leaderboard.song.name}`).url(
								s.leaderboard.song.fullCoverImage,
							),
						)
						.body(
							text(
								`${s.pp ? `${s.pp.toFixed(2)}pp | ` : ''}${(s.accuracy * 100).toFixed(2)}% | ${s.baseScore.toLocaleString('en-US')} | :globe_with_meridians: #${s.rank}\n${s.leaderboard.difficulty.difficultyName}${s.leaderboard.difficulty.stars ? ` ${s.leaderboard.difficulty.stars.toFixed(2)} ★` : ''} | ${s.leaderboard.difficulty.modeName}`,
							).verbatim(),
						)
						.action(button('BeatLeader').url(`https://beatleader.com/score/${s.id}`))
						.action(button('Replay').url(`https://replay.beatleader.com/?scoreId=${s.id}`)),
				)

				await app.channel(u.channel!).send({
					blocks: blocks(
						section(`New scores posted by <@${u.slackId}>`),
						cards.length === 1 ? cards[0]! : carousel(...cards),
					),
				})
			}
		}),
	)

	setTimeout(checkBeatleader, 300000)
}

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

checkBeatleader()
