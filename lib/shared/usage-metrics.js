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

export function monthlyStart(usage, now) {
	const start = Date.parse(usage?.periodStart);
	const end = Date.parse(usage?.periodEnd);
	const reset = Date.parse(usage?.resetAt);
	// A weekly or rolling quota cannot be compared with subscription progress.
	if (usage?.cycle !== "monthly" || !(start <= now && now < end) ||
		end - start > 32 * 86400000 || (Number.isFinite(reset) && Math.abs(end - reset) > 1000)) return null;
	return start;
}
