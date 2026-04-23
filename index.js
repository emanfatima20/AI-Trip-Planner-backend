// import express from "express";
// import cors from "cors";
// import arcjet, { tokenBucket } from "@arcjet/node";
// import dotenv from "dotenv";

// dotenv.config();

// console.log("ARCJET_KEY loaded:", process.env.ARCJET_KEY);

// const app = express();
// app.use(cors());
// app.use(express.json());

// const aj = arcjet({
//   key: process.env.ARCJET_KEY,
//   characteristics: ["ip.src"],
//   rules: [
//     tokenBucket({
//       mode: "LIVE",
//       refillRate: 3,
//       interval: 60,   // refill 3 tokens every 60 seconds
//       capacity: 3,    // max 3 requests before blocked
//     }),
//   ],
// });



// // ── NEW: Arcjet pre-flight gate before trip creation ──────────
// // Frontend calls this first; Arcjet blocks IP-level abuse.
// // The real business limit (5/month etc.) is enforced in Convex.
// app.post("/api/trip-gate", async (req, res) => {
//   try {
//     const decision = await aj.protect(req, { requested: 1 });

//     if (decision.isDenied()) {
//       return res.status(429).json({
//         allowed: false,
//         message: "Too many requests. Please wait a moment and try again.",
//       });
//     }

//     return res.status(200).json({ allowed: true });
//   } catch (err) {
//     console.error("Arcjet error:", err);
//     return res.status(500).json({ allowed: false, message: "Server error" });
//   }
// });


// app.get("/", (_req, res) => {
//   res.send("Backend running ✅ — open /rateLimit and keep refreshing!");
// });

// app.get("/rateLimit", async (req, res) => {
//   try {
//     const decision = await aj.protect(req, { requested: 1 });

//     // ✅ Correct property path: decision.reason (NOT decision.remainingTokens)
//     const remaining = decision.reason?.remaining;

//     console.log("─────────────────────────");
//     console.log("Allowed        :", !decision.isDenied());
//     console.log("Remaining tokens:", remaining);
//     console.log("─────────────────────────");

//     if (decision.isDenied()) {
//       return res.status(429).json({
//         status: "BLOCKED 🚫",
//         message: "Rate limit reached! Wait 60 seconds for tokens to refill.",
//         remainingTokens: 0,
//       });
//     }

//     return res.status(200).json({
//       status: "ALLOWED ✅",
//       message: "Request went through!",
//       remainingTokens: remaining,
//     });

//   } catch (err) {
//     console.error("Arcjet error:", err);
//     return res.status(500).json({ error: "Arcjet failed" });
//   }
// });

// const PORT = 5000;
// app.listen(PORT, () => {
//   console.log(`Server running at http://localhost:${PORT}`);
//   console.log(`Test URL: http://localhost:${PORT}/rateLimit`);
// });

import express from "express";
import cors from "cors";
import arcjet, { tokenBucket } from "@arcjet/node";
import dotenv from "dotenv";

dotenv.config();

console.log("ARCJET_KEY loaded:", process.env.ARCJET_KEY);

const app = express();
app.use(cors());
app.use(express.json());

const aj = arcjet({
  key: process.env.ARCJET_KEY,
  characteristics: ["ip.src"],
  rules: [
    tokenBucket({
      mode: "LIVE",
      refillRate: 10,
      interval: 60,
      capacity: 20,
    }),
  ],
});

app.post("/api/trip-gate", async (req, res) => {
  try {
    const decision = await aj.protect(req, { requested: 1 });
    console.log("[Arcjet] trip-gate decision — allowed:", !decision.isDenied());
    if (decision.isDenied()) {
      return res.status(429).json({
        allowed: false,
        message: "Too many requests. Please wait a moment and try again.",
      });
    }
    return res.status(200).json({ allowed: true });
  } catch (err) {
    console.error("[Arcjet] error:", err);
    return res.status(500).json({ allowed: false, message: "Server error" });
  }
});

app.get("/", (_req, res) => {
  res.send("Backend running OK");
});

app.get("/rateLimit", async (req, res) => {
  try {
    const decision = await aj.protect(req, { requested: 1 });
    const remaining = decision.reason?.remaining;
    console.log("Allowed:", !decision.isDenied(), "| Remaining:", remaining);
    if (decision.isDenied()) {
      return res.status(429).json({ status: "BLOCKED", remainingTokens: 0 });
    }
    return res.status(200).json({ status: "ALLOWED", remainingTokens: remaining });
  } catch (err) {
    console.error("Arcjet error:", err);
    return res.status(500).json({ error: "Arcjet failed" });
  }
});

const PORT = 5000;
const server = app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});

server.on("error", (err) => {
  if (err.code === "EADDRINUSE") {
    console.error(`Port ${PORT} is already in use. Run: netstat -ano | findstr :${PORT} then taskkill /PID <pid> /F`);
    process.exit(1);
  }
});