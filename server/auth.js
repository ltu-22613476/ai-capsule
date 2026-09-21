import crypto from "node:crypto";
import jwt from "jsonwebtoken";

const { GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET, JWT_SECRET, APP_URL } =
	process.env;

const STATE_COOKIE = "oauth_state";

export function startGithubLogin(res) {
	const state = crypto.randomBytes(16).toString("hex");
	res.cookie(STATE_COOKIE, state, {
		httpOnly: true,
		secure: process.env.NODE_ENV === "production",
		sameSite: "lax",
		maxAge: 5 * 60 * 1000,
	});
	const params = new URLSearchParams({
		client_id: GITHUB_CLIENT_ID,
		redirect_uri: `${APP_URL}/auth/github/callback`,
		scope: "read:user",
		state,
	});
	res.redirect(`https://github.com/login/oauth/authorize?${params}`);
}

export function stateIsValid(req, res) {
	const expected = req.cookies[STATE_COOKIE];
	res.clearCookie(STATE_COOKIE);
	return Boolean(expected) && req.query.state === expected;
}

export async function handleGithubCallback(code) {
	const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
		method: "POST",
		headers: { "Content-Type": "application/json", Accept: "application/json" },
		body: JSON.stringify({
			client_id: GITHUB_CLIENT_ID,
			client_secret: GITHUB_CLIENT_SECRET,
			code,
		}),
	});
	const tokenData = await tokenRes.json();
	if (!tokenData.access_token) throw new Error("GitHub token exchange failed");

	const userRes = await fetch("https://api.github.com/user", {
		headers: { Authorization: `Bearer ${tokenData.access_token}` },
	});
	const user = await userRes.json();

	return jwt.sign(
		{
			sub: String(user.id),
			login: user.login,
			name: user.name || user.login,
			avatar: user.avatar_url,
		},
		JWT_SECRET,
		{ expiresIn: "7d" },
	);
}

export function requireAuth(req, res, next) {
	const token = req.cookies.token;
	if (!token) return res.status(401).json({ error: "Unauthorized" });
	try {
		req.user = jwt.verify(token, JWT_SECRET);
		next();
	} catch {
		return res.status(401).json({ error: "Unauthorized" });
	}
}
