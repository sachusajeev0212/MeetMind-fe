const STATUS_STYLES = {
  scheduled: {
    label: "Scheduled",
    classes: "bg-slate-100 text-slate-700 border-slate-200",
  },
  processing: {
    label: "Processing",
    classes: "bg-blue-50 text-blue-700 border-blue-200",
  },
  draft: {
    label: "Awaiting Review",
    classes: "bg-amber-50 text-amber-800 border-amber-300",
  },
  approved: {
    label: "Approved",
    classes: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  sent: {
    label: "Sent",
    classes: "bg-green-100 text-green-800 border-green-300",
  },
  failed: {
    label: "Failed",
    classes: "bg-red-50 text-red-700 border-red-200",
  },
};

export function StatusBadge({ status = "scheduled" }) {
  const style = STATUS_STYLES[status] || STATUS_STYLES.scheduled;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${style.classes}`}
    >
      {status === "processing" && (
        <span className="h-2 w-2 animate-pulse rounded-full bg-blue-600" aria-hidden="true" />
      )}
      {style.label}
    </span>
  );
}

const STEPPER_STEPS = [
  { key: "scheduled", label: "Upload" },
  { key: "processing", label: "Process" },
  { key: "draft", label: "Review" },
  { key: "approved", label: "Approve" },
  { key: "sent", label: "Sent" },
];

export function MeetingStepper({ status = "scheduled" }) {
  const activeIndex =
    status === "failed"
      ? 1
      : Math.max(0, STEPPER_STEPS.findIndex((s) => s.key === status));

  return (
    <ol className="flex flex-wrap items-center gap-2 sm:gap-3" aria-label="Meeting progress">
      {STEPPER_STEPS.map((step, index) => {
        const isFailed = status === "failed" && index === 1;
        const isDone = !isFailed && index < activeIndex;
        const isCurrent = !isFailed && index === activeIndex;
        return (
          <li key={step.key} className="flex items-center gap-2">
            <span
              className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
                isFailed
                  ? "bg-red-600 text-white"
                  : isDone
                    ? "bg-emerald-600 text-white"
                    : isCurrent
                      ? "bg-amber-500 text-slate-950"
                      : "bg-slate-200 text-slate-600"
              }`}
            >
              {isFailed ? "!" : isDone ? "✓" : index + 1}
            </span>
            <span
              className={`text-sm font-medium ${
                isFailed
                  ? "text-red-700"
                  : isCurrent
                    ? "text-slate-900 font-semibold"
                    : "text-slate-500"
              }`}
            >
              {step.label}
            </span>
            {index < STEPPER_STEPS.length - 1 && (
              <span className="hidden h-px w-6 bg-slate-300 sm:inline-block" aria-hidden="true" />
            )}
          </li>
        );
      })}
    </ol>
  );
}

export function AiRecordingNotice() {
  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs leading-5 text-amber-900">
      <strong>Notice:</strong> Meetings uploaded here are processed and AI-summarised by MeetMind AI.
      Please verify all facts, task assignees, and deadlines before emailing attendees.
    </div>
  );
}
