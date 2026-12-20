import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiRequest } from "../lib/api";

const field =
  "w-full rounded-md border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-amber-500";
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function NewMeeting() {
  const navigate = useNavigate();
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(() => {
    const now = new Date();
    now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    return now.toISOString().slice(0, 16);
  });
  const [platform, setPlatform] = useState("Google Meet");
  const [agenda, setAgenda] = useState("");
  const [attendees, setAttendees] = useState([{ name: "", email: "" }]);
  const [directory, setDirectory] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    apiRequest("/users/directory")
      .then((res) => {
        if (active) setDirectory(res.users || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  function addDirectoryUser(person) {
    setAttendees((current) => {
      if (current.some((r) => r.email.toLowerCase() === person.email.toLowerCase())) {
        return current;
      }
      const emptyIdx = current.findIndex((r) => !r.name.trim() && !r.email.trim());
      if (emptyIdx !== -1) {
        return current.map((r, i) =>
          i === emptyIdx ? { name: person.name, email: person.email } : r,
        );
      }
      return [...current, { name: person.name, email: person.email }];
    });
  }

  function updateAttendee(index, key, value) {
    setAttendees((current) =>
      current.map((row, idx) => (idx === index ? { ...row, [key]: value } : row)),
    );
  }

  function addAttendeeRow() {
    setAttendees((current) => [...current, { name: "", email: "" }]);
  }

  function removeAttendeeRow(index) {
    setAttendees((current) =>
      current.length === 1 ? [{ name: "", email: "" }] : current.filter((_, idx) => idx !== index),
    );
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError("Enter a meeting title.");
      return;
    }

    const filledAttendees = attendees
      .map((row) => ({ name: row.name.trim(), email: row.email.trim().toLowerCase() }))
      .filter((row) => row.name || row.email);

    for (const row of filledAttendees) {
      if (!row.name) {
        setError(`Enter a name for attendee ${row.email}.`);
        return;
      }
      if (!EMAIL_REGEX.test(row.email)) {
        setError(`Enter a valid email address for ${row.name}.`);
        return;
      }
    }

    setSubmitting(true);
    try {
      const result = await apiRequest("/meetings", {
        method: "POST",
        body: {
          title: trimmedTitle,
          date: date ? new Date(date).toISOString() : null,
          platform,
          agenda: agenda.trim(),
          attendees: filledAttendees,
        },
      });
      navigate(`/meetings/${result.meeting.id}`);
    } catch (requestError) {
      setError(requestError.message || "Unable to create the meeting.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-6 py-10">
      <Link to="/dashboard" className="text-sm font-semibold text-slate-500 hover:text-slate-900">
        ← Back to dashboard
      </Link>
      <h1 className="mt-3 font-serif text-3xl font-bold text-slate-900">New meeting</h1>
      <p className="mt-1 text-slate-500">
        Add the meeting details and attendee list so MeetMind AI can match extracted tasks and send personalized emails.
      </p>

      <form
        onSubmit={handleSubmit}
        className="mt-8 space-y-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
      >
        <div>
          <label htmlFor="meeting-title" className="mb-1.5 block text-sm font-semibold text-slate-700">
            Meeting title *
          </label>
          <input
            id="meeting-title"
            type="text"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="e.g., Weekly Product Sync"
            className={field}
            required
            maxLength={160}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="meeting-date" className="mb-1.5 block text-sm font-semibold text-slate-700">
              Date &amp; time
            </label>
            <input
              id="meeting-date"
              type="datetime-local"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              className={field}
            />
          </div>

          <div>
            <label htmlFor="meeting-platform" className="mb-1.5 block text-sm font-semibold text-slate-700">
              Platform
            </label>
            <select
              id="meeting-platform"
              value={platform}
              onChange={(event) => setPlatform(event.target.value)}
              className={field}
            >
              <option value="Google Meet">Google Meet</option>
              <option value="Zoom">Zoom</option>
              <option value="Microsoft Teams">Microsoft Teams</option>
              <option value="In-person">In-person</option>
              <option value="Other">Other</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="meeting-agenda" className="mb-1.5 block text-sm font-semibold text-slate-700">
            Agenda / notes (optional)
          </label>
          <textarea
            id="meeting-agenda"
            rows={2}
            value={agenda}
            onChange={(event) => setAgenda(event.target.value)}
            placeholder="Brief meeting context..."
            className={field}
            maxLength={5000}
          />
        </div>

        <div>
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-700">Attendees</h2>
              <p className="text-xs text-slate-500">
                Whisper does not identify speakers, so task matching uses the names listed here.
              </p>
            </div>
            <button
              type="button"
              onClick={addAttendeeRow}
              className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              + Add attendee
            </button>
          </div>

          <div className="mt-3 space-y-2.5">
            {directory.length > 0 && (
              <div className="mb-3 rounded-lg bg-slate-50 p-3">
                <p className="mb-2 text-xs font-semibold text-slate-600">
                  Quick-add registered users:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {directory.map((person) => (
                    <button
                      key={person.id}
                      type="button"
                      onClick={() => addDirectoryUser(person)}
                      className="rounded-full border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-amber-400 hover:bg-amber-50"
                    >
                      + {person.name} <span className="text-slate-400">({person.role})</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
            {attendees.map((row, index) => (
              <div key={index} className="grid gap-2 sm:grid-cols-[1fr_1.2fr_auto]">
                <input
                  type="text"
                  value={row.name}
                  onChange={(event) => updateAttendee(index, "name", event.target.value)}
                  placeholder="Full name (e.g., Priya Nair)"
                  aria-label={`Attendee ${index + 1} name`}
                  className={field}
                  maxLength={120}
                />
                <input
                  type="email"
                  value={row.email}
                  onChange={(event) => updateAttendee(index, "email", event.target.value)}
                  placeholder="priya@example.com"
                  aria-label={`Attendee ${index + 1} email`}
                  className={field}
                  maxLength={254}
                />
                <button
                  type="button"
                  onClick={() => removeAttendeeRow(index)}
                  aria-label={`Remove attendee ${index + 1}`}
                  className="rounded-md border border-slate-200 px-3 py-2 text-sm text-slate-500 hover:border-red-300 hover:bg-red-50 hover:text-red-700"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        </div>

        {error && (
          <p role="alert" className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </p>
        )}

        <div className="flex items-center justify-end gap-3 pt-2">
          <Link
            to="/dashboard"
            className="rounded-md border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-md bg-amber-500 px-6 py-2.5 text-sm font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-60"
          >
            {submitting ? "Creating..." : "Create meeting & upload →"}
          </button>
        </div>
      </form>
    </div>
  );
}

export default NewMeeting;
