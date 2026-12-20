import { useState } from "react";

function SummaryPanel({ meeting, canShare, onSummarize, summarizing }) {
  const [copyMessage, setCopyMessage] = useState("");

  async function copyNotes() {
    const text = [
      meeting.summary,
      ...(meeting.keyPoints || []),
      ...(meeting.actionItems || []).map((item) => `${item.text}${item.assignee ? ` — ${item.assignee}` : ""}`),
      meeting.transcriptText,
      ...(meeting.transcriptSegments || []).map((segment) => segment.text),
    ].filter(Boolean).join("\n");

    try {
      await navigator.clipboard.writeText(text);
      setCopyMessage("Meeting notes copied.");
    } catch (error) {
      console.error("Unable to copy meeting notes:", error);
      setCopyMessage("Clipboard access was denied by the browser.");
    }
  }

  return (
    <div className="rounded-xl bg-white p-6 shadow">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif text-xl font-bold">Meeting Summary</h2>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-100"
          >
            Print / Save PDF
          </button>
          {canShare && (
            <>
              <button
                type="button"
                onClick={onSummarize}
                disabled={summarizing}
                className="rounded-md bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-60"
              >
                {summarizing ? "Summarizing locally..." : "Generate local summary"}
              </button>
              <button
                type="button"
                onClick={copyNotes}
                className="rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700"
              >
                Copy notes
              </button>
            </>
          )}
        </div>
      </div>

      {meeting.summary ? (
        <p className="mt-4 whitespace-pre-wrap leading-7 text-slate-700">{meeting.summary}</p>
      ) : (
        <p className="mt-4 leading-7 text-slate-500">
          A summary will appear here when one is added.
        </p>
      )}

      <h3 className="mt-6 font-semibold">Key points</h3>
      {meeting.keyPoints?.length ? (
        <ul className="mt-2 list-disc space-y-1 pl-5 text-slate-700">
          {meeting.keyPoints.map((point, index) => <li key={`${index}-${point}`}>{point}</li>)}
        </ul>
      ) : (
        <p className="mt-2 text-slate-500">No key points yet.</p>
      )}

      <h3 className="mt-6 font-semibold">Action items</h3>
      {meeting.actionItems?.length ? (
        <ul className="mt-2 space-y-2">
          {meeting.actionItems.map((item, index) => (
            <li key={`${index}-${item.text}`} className="rounded-lg border border-slate-200 p-3 text-sm">
              <p className="font-medium text-slate-800">{item.text}</p>
              {(item.assignee || item.dueDate) && (
                <p className="mt-1 text-slate-500">
                  {[item.assignee, item.dueDate && new Date(item.dueDate).toLocaleDateString()]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-2 rounded-lg border border-slate-200 p-4 text-slate-500">
          No action items yet.
        </div>
      )}
      {copyMessage && <p role="status" className="mt-3 text-sm text-slate-600">{copyMessage}</p>}
    </div>
  );
}

export default SummaryPanel;
