/**
 * Global test setup (docs/08 §11):
 * NODE_ENV=test → env.ts selects MONGODB_URI_TEST and better-auth turns its
 * rate limiter off (shared-IP keys would throttle the suite; the limiter is
 * verified manually per docs/12 §6.6).
 */
process.env.NODE_ENV = "test";
process.env.LOG_LEVEL = "error";
// The security suite makes hundreds of requests in seconds; the global
// express-rate-limit (env-driven) must not throttle it. Set BEFORE env.ts
// is imported — dotenv never overrides existing process.env values.
process.env.RATE_LIMIT_MAX = "1000000";
process.env.AUTH_RATE_LIMIT_MAX = "1000000";

const { default: mongoose } = await import("mongoose");
const { mongoUri } = await import("../src/config/env.js");

// Atlas over the public internet can stall briefly — tolerate it instead of
// surfacing buffering timeouts as 500s mid-suite. (Mongoose 9: buffering is
// a global MongooseOptions setting, no longer a connect() option.)
mongoose.set("bufferTimeoutMS", 60_000);
await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 15_000 });
