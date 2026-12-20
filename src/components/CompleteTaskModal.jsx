import { useState } from "react";
import Modal from "./Modal";

const field =
  "w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-amber-500";

function CompleteTaskForm({ task, targetStatus = "in_review", onSubmit, onClose, submitting }) {
  const [note, setNote] = useState(task?.completionNote || "");
  const [links, setLinks] = useState(() =>
    task?.proofLinks?.length
      ? task.proofLinks.map((l) => ({ label: l.label || "", url: l.url || "" }))
      : [{ label: "", url: "" }],
  );
  const [localError, setLocalError] = useState("");

  const isReviewSubmit = targetStatus === "in_review";

  function updateLink(index, key, value) {
    setLinks((curr) =>
      curr.map((row, idx) => (idx === index ? { ...row, [key]: value } : row)),
    );
  }

  function addLinkRow() {
    setLinks((curr) => (curr.length >= 5 ? curr : [...curr, { label: "", url: "" }]));
  }

  function removeLinkRow(index) {
    setLinks((curr) =>
      curr.length === 1 ? [{ label: "", url: "" }] : curr.filter((_, idx) => idx !== index),
    );
  }

  function handleSubmit(event) {
    event.preventDefault();
    setLocalError("");

    const cleanedLinks = [];
    for (const row of links) {
      const url = row.url.trim();
      if (!url) continue;
      if (!/^https?:\/\/.+/i.test(url)) {
        setLocalError(`Proof link must start with https:// or http:// (${url}).`);
        return;
      }
      cleanedLinks.push({ label: row.label.trim(), url });
    }

    const trimmedNote = note.trim();
    if (!cleanedLinks.length && trimmedNote.length < 5) {
      setLocalError(
        "Add at least one proof link (GitHub, Drive, Figma, live URL) or a short completion note (5+ characters).",
      );
      return;
    }

    onSubmit({
      status: targetStatus,
      completionNote: trimmedNote,
      proofLinks: cleanedLinks,
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-800">
        <span className="block text-[11px] font-bold uppercase tracking-wide text-slate-500">
          Task
        </span>
        <span className="font-semibold">{task.text || task.name}</span>
      </div>

      {isReviewSubmit && (
        <p className="rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-900">
          Once submitted, your manager or admin will review your proof and either{" "}
          <strong>approve &amp; mark it done</strong> or send it back with feedback.
        </p>
      )}

      <div>
        <div className="flex items-center justify-between">
          <label className="text-sm font-semibold text-slate-700">
            Proof links (GitHub, Drive, Figma, live site)
          </label>
          {links.length < 5 && (
            <button
              type="button"
              onClick={addLinkRow}
              className="text-xs font-semibold text-amber-700 hover:underline"
            >
              + Add link
            </button>
          )}
        </div>
        <div className="mt-2 space-y-2">
          {links.map((row, index) => (
            <div key={index} className="grid gap-2 sm:grid-cols-[0.8fr_1.5fr_auto]">
              <input
                type="text"
                value={row.label}
                maxLength={80}
                onChange={(e) => updateLink(index, "label", e.target.value)}
                placeholder="Label (e.g., GitHub PR)"
                className={field}
              />
              <input
                type="url"
                value={row.url}
                maxLength={500}
                onChange={(e) => updateLink(index, "url", e.target.value)}
                placeholder="https://github.com/..."
                className={field}
              />
              <button
                type="button"
                onClick={() => removeLinkRow(index)}
                aria-label={`Remove link ${index + 1}`}
                className="rounded-md border border-slate-200 px-2.5 text-xs font-semibold text-slate-500 hover:bg-red-50 hover:text-red-700"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      </div>

      <div>
        <label htmlFor="completion-note" className="mb-1 block text-sm font-semibold text-slate-700">
          Completion note / summary
        </label>
        <textarea
          id="completion-note"
          rows={3}
          maxLength={1000}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Briefly describe what was completed or tested..."
          className={field}
        />
      </div>

      {localError && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
          {localError}
        </p>
      )}

      <div className="flex justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={submitting}
          className={`rounded-md px-5 py-2 text-sm font-semibold text-white disabled:opacity-60 ${
            isReviewSubmit
              ? "bg-blue-600 hover:bg-blue-700"
              : "bg-emerald-600 hover:bg-emerald-700"
          }`}
        >
          {submitting
            ? "Submitting..."
            : isReviewSubmit
              ? "Submit proof for review"
              : "Save proof & mark done"}
        </button>
      </div>
    </form>
  );
}

function CompleteTaskModal({
  task,
  targetStatus = "in_review",
  title,
  onSubmit,
  onClose,
  submitting = false,
}) {
  const heading =
    title ||
    (targetStatus === "in_review"
      ? "Submit Proof for Review"
      : "Submit Completion Proof");

  return (
    <Modal open={Boolean(task)} title={heading} onClose={onClose}>
      {task && (
        <CompleteTaskForm
          key={`${task.id}-${targetStatus}`}
          task={task}
          targetStatus={targetStatus}
          onSubmit={onSubmit}
          onClose={onClose}
          submitting={submitting}
        />
      )}
    </Modal>
  );
}

export default CompleteTaskModal;
