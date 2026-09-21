import "dotenv/config";
import express from "express";
import cookieParser from "cookie-parser";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import {
	startGithubLogin,
	stateIsValid,
	handleGithubCallback,
	requireAuth,
} from "./auth.js";
import capsulesRouter from "./routes/capsules.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const isProd = process.env.NODE_ENV === "production";
const port = Number(process.env.PORT || 4000);

app.use(express.json());
app.use(cookieParser());

app.use((req, res, next) => {
	console.log(`[API] ${req.method} ${req.originalUrl}`);
	next();
});

app.get("/api/health", (req, res) => res.json({ status: "ok" }));

app.get("/login", (req, res) => startGithubLogin(res));

app.get("/auth/github/callback", async (req, res) => {
	try {
		if (!stateIsValid(req, res)) {
			return res
				.status(400)
				.send("Invalid OAuth state. Restart the login from /login.");
		}
		const token = await handleGithubCallback(req.query.code);
		res.cookie("token", token, {
			httpOnly: true,
			secure: isProd,
			sameSite: "lax",
			maxAge: 7 * 24 * 60 * 60 * 1000,
		});
		res.redirect("/dashboard");
	} catch (error) {
		console.error("OAuth callback failed:", error.message);
		res.redirect("/?error=oauth_failed");
	}
});

app.get("/api/me", requireAuth, (req, res) => {
	res.json({
		login: req.user.login,
		name: req.user.name,
		avatar: req.user.avatar,
	});
});

app.post("/api/logout", (req, res) => {
	res.clearCookie("token");
	res.status(204).end();
});

app.use("/api/capsules", requireAuth, capsulesRouter);

const clientDist = path.join(__dirname, "..", "client", "dist");
if (isProd && fs.existsSync(clientDist)) {
	app.use(express.static(clientDist));
	app.get("*", (req, res) => res.sendFile(path.join(clientDist, "index.html")));
} else {
	app.use((req, res) => {
		res
			.status(404)
			.json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
	});
}

app.use((error, req, res, next) => {
	console.error(error);
	res
		.status(500)
		.json({ error: "Server error. Check the backend terminal for details." });
});

app.listen(port, () => {
	console.log("============================================================");
	console.log(" AI Capsule backend is running");
	console.log("============================================================");
	console.log(`Base URL: http://localhost:${port}`);
	console.log("GET  /api/health");
	console.log("GET  /login");
	console.log("GET  /auth/github/callback");
	console.log("GET  /api/capsules (protected)");
	console.log("POST /api/capsules (protected)");
	console.log("PUT  /api/capsules/:id (protected)");
	console.log("DELETE /api/capsules/:id (protected)");
});
