import session from "express-session";
import { MongoStore } from "connect-mongo";

const SESSION_DURATION_MS = 1000 * 60 * 60 * 24 * 30;
const sessionSecret = process.env.SESSION_SECRET;
const mongoUrl = process.env.MONGODB_URI;

if (!sessionSecret) {
  throw new Error("SESSION_SECRET must be set.");
}

if (!mongoUrl) {
  throw new Error("MONGODB_URI must be set.");
}

const sessionConfig = session({
  secret: sessionSecret,
  resave: false,
  saveUninitialized: false,
  store: MongoStore.create({
    mongoUrl,
    ttl: SESSION_DURATION_MS / 1000,
  }),
  rolling: true,
  cookie: {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    maxAge: SESSION_DURATION_MS,
  },
});

export default sessionConfig;
