import session from "express-session";
import { default as MongoStore } from "connect-mongo";

const SESSION_DURATION_MS = 1000 * 60 * 60 * 24 * 30;

const sessionConfig = session({
  secret: process.env.SESSION_SECRET!,
  resave: false,
  saveUninitialized: false,
  store: MongoStore.create({
    mongoUrl: process.env.MONGODB_URI!,
    ttl: SESSION_DURATION_MS / 1000,
  }),
  rolling: true,
  cookie: {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: SESSION_DURATION_MS,
  },
});

export default sessionConfig;
