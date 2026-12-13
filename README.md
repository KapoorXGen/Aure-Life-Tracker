# Aure Life Tracker

## Deploy to Vercel

Deploy the client and API as two separate Vercel projects from this repository:

1. Create a Vercel project with the root directory set to `client`. Use the default Next.js build settings.
2. Create a second Vercel project with the root directory set to `server`. Vercel detects the Express app in `server/src/app.ts` and serves its `/api/*` routes.
3. Add the server environment variables below to the server project. Set `CORS_ORIGINS` to the exact client production origin (for example, `https://your-client.vercel.app`).
4. Deploy the server, then set `NEXT_PUBLIC_API_URL` in the client project to the server URL followed by `/api` (for example, `https://your-server.vercel.app/api`) and redeploy the client.

### Server environment variables

- `MONGODB_URI`: MongoDB connection string. Ensure the database accepts connections from the deployed server.
- `SESSION_SECRET`: A long, randomly generated secret.
- `RESEND_API_KEY`: Resend API key for email features.
- `CORS_ORIGINS`: Comma-separated list of allowed client origins. Include localhost if you also need local development.

### Client environment variables

- `NEXT_PUBLIC_API_URL`: Public API base URL ending in `/api`. For local development, use `http://localhost:5000/api`.

Local environment templates are in `client/.env.example` and `server/.env.example`. Copy the client template to `client/.env.local` and the server template to `server/.env` for local development; never commit populated environment files.
