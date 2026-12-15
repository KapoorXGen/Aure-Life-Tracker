# Aure Life Tracker

## Deploy to Vercel

Deploy the client and API as two separate Vercel projects from this repository:

1. Create a Vercel project with the root directory set to `client`. Use the default Next.js build settings.
2. Create a second Vercel project with the root directory set to `server`. Vercel detects the Express app in `server/src/app.ts` and serves its `/api/*` routes.
3. Add the server environment variables below to the server project. Include the local client origin in `CORS_ORIGINS` when developing locally.
4. Add `API_SERVER_ORIGIN` to the client Vercel project, using the server project's origin (for example, `https://your-server.vercel.app`, without `/api`), then deploy the client. The client proxies `/api/*` requests through its own origin so session cookies work in production.

### Server environment variables

- `MONGODB_URI`: MongoDB connection string. Ensure the database accepts connections from the deployed server.
- `SESSION_SECRET`: A long, randomly generated secret.
- `RESEND_API_KEY`: Resend API key for email features.
- `CORS_ORIGINS`: Comma-separated list of allowed client origins. Include localhost if you also need local development.

### Client environment variables

- `API_SERVER_ORIGIN`: Required in the client Vercel project. Set it to the server project's origin, without a path (for example, `https://your-server.vercel.app`).
- `NEXT_PUBLIC_API_URL`: Optional for local development; defaults to `http://localhost:5000/api`. Production builds use the same-origin `/api` proxy instead.

Study plans and progress are stored per account in MongoDB and shared between local and deployed clients. Existing browser-saved Studies data is merged into the account the next time the Studies page loads.

For local development, run the API from `server` with `npm run dev` and the client from `client` with `npm run dev`. Copy `server/.env.example` to `server/.env`; never commit populated environment files.
