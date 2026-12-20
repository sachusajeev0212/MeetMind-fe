export function formatStageLabel(stage) {
  if (typeof stage === "string" && stage.startsWith("loading-whisper:")) {
    const pct = stage.split(":")[1];
    return `Loading local Whisper model (${pct}%)...`;
  }
  const map = {
    queued: "Queued for processing...",
    "parsing-transcript": "Parsing transcript file...",
    "converting-audio": "Converting media to 16 kHz mono WAV (FFmpeg)...",
    "decoding-audio": "Decoding audio samples...",
    "loading-whisper": "Loading local Whisper model (first run downloads weights)...",
    transcribing: "Transcribing speech with Whisper...",
    "analyzing-ai": "Generating summary and extracting tasks with Gemini AI...",
  };
  return map[stage] || "Processing meeting...";
}

export function toDateInputValue(raw) {
  if (!raw || typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const isoMatch = trimmed.match(/^(\d{4}-\d{2}-\d{2})T/);
  if (isoMatch) return isoMatch[1];
  return "";
}

export function formatDueLabel(raw) {
  if (!raw || typeof raw !== "string") return "";
  const iso = toDateInputValue(raw);
  if (!iso) return raw.trim();
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  if (Number.isNaN(date.getTime())) return raw.trim();
  return date.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
