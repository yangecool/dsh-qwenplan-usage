// Never add media subcounts or cached input to total_tokens. These are
// independent series and can overlap.
export const CORE = ["total", "input", "cached", "output"];
export const EXTRA = [
	"image_tokens", "video_tokens", "audio_tokens", "characters", "duration",
	"output_image_count", "image_count", "video_count", "audio_count",
	"web_search_count", "tool_count", "reasoning_tokens", "cache_creation_input_tokens"
];

export function sumCounts(rows, keys) {
	const totals = {};
	for (const key of keys) {
		let sum = 0;
		for (const row of rows) {
			const value = row[key];
			if (!Number.isFinite(value) || sum + value > Number.MAX_SAFE_INTEGER) {
				sum = null;
				break;
			}
			sum += value;
		}
		totals[key] = rows.length ? sum : null;
	}
	return totals;
}

const HOUR = 3600000;
const DAY = 24 * HOUR;

// Only a confirmed monthly subscription drives the progress bar and saved
// calibration. The two APIs can round their timestamps to different minutes.
export function monthlyStart(usage, now) {
	const start = Date.parse(usage?.periodStart);
	const end = Date.parse(usage?.periodEnd);
	const reset = Date.parse(usage?.resetAt);
	if (usage?.cycle !== "monthly" || !(start <= now && now < end) ||
		end - start > 32 * DAY || (Number.isFinite(reset) && (reset <= now || Math.abs(end - reset) > 60000))) return null;
	return start;
}

// Shift an anniversary in UTC+8 without letting March 31 overflow February.
function monthAt(anchor, offset) {
	const date = new Date(anchor + 8 * HOUR);
	const day = date.getUTCDate();
	date.setUTCMonth(date.getUTCMonth() + offset + 1, 0);
	date.setUTCDate(Math.min(day, date.getUTCDate()));
	return date.getTime() - 8 * HOUR;
}

/** Resolve the Credits counter's start, independently of the subscription term. */
export function quotaStart(usage, now) {
	const confirmed = monthlyStart(usage, now);
	if (confirmed != null) return confirmed;
	const monthly = usage?.cycle === "monthly";
	const span = usage?.cycle === "weekly" ? 7 * DAY : usage?.cycle === "fiveHour" ? 5 * HOUR : null;
	if ((!monthly && !span) || !Number.isFinite(now)) return null;
	const start = Date.parse(usage.periodStart);
	const end = Date.parse(usage.periodEnd);
	const reset = Date.parse(usage.resetAt);
	if (Number.isFinite(reset)) {
		if (reset <= now) return null;
		const from = monthly ? monthAt(reset, -1) : reset - span;
		if (from > now) return null;
		// A new activation or upgrade can shorten the first window.
		return start <= now ? Math.max(start, from) : from;
	}
	if (end <= now || start > now) return null;
	if (!Number.isFinite(start)) {
		const from = monthly && Number.isFinite(end) ? monthAt(end, -1) : null;
		return from != null && from <= now ? from : null;
	}
	// With no reset, the activation bounds the first short window. Later
	// weekly / five-hour counters may reset independently of activation.
	if (!monthly) return now - start < span ? start : null;
	// Long subscriptions without a reset date use the most recent anniversary.
	const a = new Date(start + 8 * HOUR);
	const b = new Date(now + 8 * HOUR);
	const months = 12 * (b.getUTCFullYear() - a.getUTCFullYear()) + b.getUTCMonth() - a.getUTCMonth();
	const anniversary = monthAt(start, months);
	return anniversary <= now ? anniversary : monthAt(start, months - 1);
}
