function ProofPreview({ task }) {
  const hasNote = Boolean(task?.completionNote?.trim());
  const hasLinks = Boolean(task?.proofLinks?.length);
  if (!hasNote && !hasLinks) return null;

  return (
    <div className="mt-4 rounded-lg border border-emerald-200 bg-white/90 p-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] font-bold uppercase tracking-wide text-emerald-800">
        <span>✓ Completion Proof</span>
        {task.completedAt && (
          <span className="font-medium normal-case text-slate-500">
            {task.completedBy?.name ? `${task.completedBy.name} · ` : ""}
            {new Date(task.completedAt).toLocaleDateString()}
          </span>
        )}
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
              className="inline-flex max-w-full items-center gap-1 truncate rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-800 hover:bg-emerald-100"
            >
              🔗 {link.label || link.url}
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

export default ProofPreview;
