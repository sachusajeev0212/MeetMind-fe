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
