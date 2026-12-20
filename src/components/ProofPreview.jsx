function ProofPreview({ task }) {
  const hasNote = Boolean(task?.completionNote?.trim());
  const hasLinks = Boolean(task?.proofLinks?.length);
  const hasReviewNote =
    task?.status === "todo" && Boolean(task?.reviewNote?.trim());
  const isReview = task?.status === "in_review" || task?.status === "Review";
  const isDone = task?.status === "done" || task?.status === "Done";

  if (!hasNote && !hasLinks && !hasReviewNote) return null;

  return (
    <div className="mt-4 space-y-2.5">
      {hasReviewNote && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
          <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] font-bold uppercase tracking-wide text-amber-800">
            <span>↩ Changes Requested</span>
            {task.reviewedAt && (
              <span className="font-medium normal-case text-amber-700">
                {task.reviewedBy?.name ? `${task.reviewedBy.name} · ` : ""}
                {new Date(task.reviewedAt).toLocaleDateString()}
              </span>
            )}
          </div>
          <p className="mt-1 whitespace-pre-wrap leading-5">{task.reviewNote}</p>
        </div>
      )}

      {(hasNote || hasLinks) && (
        <div
          className={`rounded-lg border p-3 text-xs ${
            isReview
              ? "border-blue-200 bg-blue-50/70"
              : "border-emerald-200 bg-white/90"
          }`}
        >
          <div
            className={`flex flex-wrap items-center justify-between gap-1 text-[10px] font-bold uppercase tracking-wide ${
              isReview ? "text-blue-800" : "text-emerald-800"
            }`}
          >
            <span>{isReview ? "Submitted Proof (Awaiting Review)" : "✓ Approved Proof"}</span>
            {isDone && task.completedAt ? (
              <span className="font-medium normal-case text-slate-500">
                Approved{task.reviewedBy?.name ? ` by ${task.reviewedBy.name}` : ""} ·{" "}
                {new Date(task.completedAt).toLocaleDateString()}
              </span>
            ) : task.submittedAt ? (
              <span className="font-medium normal-case text-slate-500">
                {task.submittedBy?.name ? `${task.submittedBy.name} · ` : ""}
                {new Date(task.submittedAt).toLocaleDateString()}
              </span>
            ) : null}
          </div>
          {hasNote && (
            <p className="mt-1.5 whitespace-pre-wrap leading-5 text-slate-700">
              {task.completionNote}
            </p>
          )}
          {hasLinks && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {task.proofLinks.map((link, idx) => (
                <a
                  key={`${link.url}-${idx}`}
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`inline-flex max-w-full items-center gap-1 truncate rounded-full border px-2.5 py-0.5 font-semibold ${
                    isReview
                      ? "border-blue-300 bg-white text-blue-800 hover:bg-blue-100"
                      : "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                  }`}
                >
                  🔗 {link.label || link.url}
                </a>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default ProofPreview;
