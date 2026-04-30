# beatstalker

A Slack bot that posts an update in a channel whenever you post a new score to [BeatLeader](https://beatleader.com). Written for the Hack Club Slack.

## Usage

Go to any channel and run the `/beatstalker` command. This will guide you to link your BeatLeader account with OAuth.

## Self-hosting instructions

1. Get a BeatLeader OAuth client ID and secret from [its developer portal](https://beatleader.com/developer).
2. Create an app on Slack's [developer portal](https://api.slack.com/apps) with the manifest in `app_manifest.json`.
3. Create a `.env` file and fill it out based on the contents of `.env.example`.
4. Run `bun db:migrate` to initialize the database.
5. Run `bun index.ts` to start the bot.

## Tech stack

This project uses the Bun JS/TS runtime, Drizzle ORM for database, and [slack.ts](https://github.com/jollyroger182/slack.ts) to interact with Slack.
