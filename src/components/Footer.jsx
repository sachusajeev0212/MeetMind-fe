function Footer() {
  return (
    <footer className="mt-auto">
      <div className="bg-slate-900 text-white">
        <div className="mx-auto grid max-w-7xl gap-8 px-6 py-10 md:grid-cols-3">
          <div>
            <h3 className="font-serif text-base font-semibold uppercase tracking-wide text-amber-300">
              MeetMind AI
            </h3>
            <p className="mt-3 text-sm leading-6 text-slate-300">
              Turn meeting recordings or exported transcripts into brief summaries,
              decisions, and per-attendee tasks using free tools only.
            </p>
          </div>

          <div>
            <h3 className="font-serif text-base font-semibold uppercase tracking-wide text-amber-300">
              Free-first stack
            </h3>
            <p className="mt-3 text-sm leading-6 text-slate-300">
              Local Whisper transcription in Node.js, Gemini free-tier structured
              summaries, and personalized Gmail SMTP delivery with host review.
            </p>
          </div>

          <div>
            <h3 className="font-serif text-base font-semibold uppercase tracking-wide text-amber-300">
              AI notice
            </h3>
            <p className="mt-3 text-sm leading-6 text-slate-300">
              Summaries and extracted tasks are AI-generated. Always review and
              verify assignments and deadlines before emailing attendees.
            </p>
          </div>
        </div>
      </div>
      <div className="bg-slate-950 py-3 text-center text-xs text-slate-300">
        MeetMind AI · Copyright © 2026 All rights reserved
      </div>
    </footer>
  );
}

export default Footer;
