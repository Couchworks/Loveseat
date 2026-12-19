import SmeeClient from 'smee-client'

const source = process.env.SMEE_URL
if (!source) {
  console.error("Set SMEE_URL in .env to your channel from https://smee.io/new, the GitHub App's webhook URL in dev.")
  process.exit(1)
}

const target = `http://localhost:${process.env.PORT ?? 3000}/webhooks/github`
await new SmeeClient({ source, target }).start()
