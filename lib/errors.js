// @ts-check
/**
 * Error vocabulary shared by every layer.
 *
 * Codes fall into three families:
 *   SIGN_IN_REQUIRED            the stored token no longer works
 *   UPSTREAM_*                  the gateway answered, but not with usable data
 *   AUTH_*                      the device-flow surface failed
 */

export class PlanError extends Error {
	/**
	 * @param {string} code
	 * @param {string} [message]
	 */
	constructor(code, message) {
		super(message ?? code);
		this.name = "PlanError";
		this.code = code;
	}
}

const SECRET_PATTERNS = [
	/sk-[A-Za-z0-9._-]{6,}/g,
	/cliAccessToken["']?\s*[:=]\s*["']?[A-Za-z0-9._-]+/gi,
	/access_token["']?\s*[:=]\s*["']?[A-Za-z0-9._-]+/gi,
	/Bearer\s+[A-Za-z0-9._~+/=-]+/gi,
	/"(?:AccessToken|RefreshToken|Token)"\s*:\s*"[^"]+"/g
];

/** Drop anything credential-shaped before a message leaves the plugin. */
export function safeMessage(error, limit = 180) {
	let text = String(error instanceof Error ? error.message : error);
	for (const pattern of SECRET_PATTERNS) text = text.replace(pattern, "REDACTED");
	return text.slice(0, limit);
}

/** The public code for any thrown value. */
export function errorCode(error) {
	return error instanceof PlanError ? error.code : "UPSTREAM_FAILED";
}