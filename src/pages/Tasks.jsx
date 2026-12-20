import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Modal from "../components/Modal";
import CompleteTaskModal from "../components/CompleteTaskModal";
import ProofPreview from "../components/ProofPreview";
import { useRole } from "../context/role";
import { apiRequest } from "../lib/api";
import { formatDueLabel, toDateInputValue } from "../lib/meetingLabels";

const field =
  "w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-amber-500";
const filterField =
  "rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-amber-500";

const PRIORITY_STYLES = {
  High: "border-red-200 bg-red-50 text-red-700",
  Medium: "border-sky-200 bg-sky-50 text-sky-700",
  Low: "border-slate-200 bg-slate-100 text-slate-600",
};

const PRIORITY_ORDER = { High: 0, Medium: 1, Low: 2 };

function taskStage(task) {
  if (task.status === "done" || task.status === "Done") return "done";
  if (task.status === "in_review" || task.status === "Review") return "in_review";
  return "todo";
}

function isUnassigned(task) {
  return (
    !task.assigneeEmail ||
    !task.assigneeName ||
    task.assigneeName.trim().toLowerCase() === "unassigned"
  );
}

function initialsOf(name) {
  return String(name || "?")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("");
}

function attendeeOptionsForTask(task, allAttendees) {
  const map = new Map();
  for (const person of task?.meeting?.attendees || []) {
    if (person?.email) map.set(person.email.toLowerCase(), person);
  }
  for (const person of allAttendees) {
    if (person?.email && !map.has(person.email.toLowerCase())) {
      map.set(person.email.toLowerCase(), person);
    }
  }
  if (task?.assigneeEmail && !map.has(task.assigneeEmail.toLowerCase())) {
    map.set(task.assigneeEmail.toLowerCase(), {
      name: task.assigneeName || task.assigneeEmail,
      email: task.assigneeEmail,
    });
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
}

function Tasks() {
  const { role } = useRole();
  const canManage = role === "Admin" || role === "Manager";
  const [tasks, setTasks] = useState([]);
  const [meetings, setMeetings] = useState([]);
  const [directory, setDirectory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [savingId, setSavingId] = useState("");

  // Filters & sorting
  const [search, setSearch] = useState("");
  const [personFilter, setPersonFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [meetingFilter, setMeetingFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [sortBy, setSortBy] = useState("review_first");

  // Create / Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [formText, setFormText] = useState("");
  const [formMeetingId, setFormMeetingId] = useState("");
  const [formAssigneeEmail, setFormAssigneeEmail] = useState("");
  const [formDue, setFormDue] = useState("");
  const [formPriority, setFormPriority] = useState("Medium");
  const [formStatus, setFormStatus] = useState("todo");
  const [submitting, setSubmitting] = useState(false);

  // Proof modal state
  const [proofTask, setProofTask] = useState(null);
  const [proofTargetStatus, setProofTargetStatus] = useState("in_review");
  const [proofSubmitting, setProofSubmitting] = useState(false);

  // Request-changes feedback modal state (Admin/Manager)
  const [changesTask, setChangesTask] = useState(null);
  const [changesNote, setChangesNote] = useState("");
  const [changesSubmitting, setChangesSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const requests = [apiRequest("/tasks"), apiRequest("/meetings")];
        if (canManage) requests.push(apiRequest("/users/directory"));
        const [tasksRes, meetingsRes, dirRes] = await Promise.all(requests);
        if (!active) return;
        setTasks(tasksRes.tasks || []);
        setMeetings(meetingsRes.meetings || []);
        setDirectory(dirRes?.users || []);
        setError("");
      } catch (requestError) {
        if (active) setError(requestError.message || "Unable to load tasks.");
      } finally {
        if (active) setLoading(false);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, [canManage]);

  function showToast(msg) {
    setToast(msg);
    window.setTimeout(() => {
      setToast((current) => (current === msg ? "" : current));
    }, 2600);
  }

  const allAttendees = useMemo(() => {
    const map = new Map();
    for (const user of directory) {
      if (user?.email) {
        map.set(user.email.toLowerCase(), {
          name: user.name,
          email: user.email.toLowerCase(),
        });
      }
    }
    for (const meeting of meetings) {
      for (const person of meeting.attendees || []) {
        if (person?.email) {
          map.set(person.email.toLowerCase(), {
            name: person.name,
            email: person.email.toLowerCase(),
          });
        }
      }
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [directory, meetings]);

  const peopleFilterOptions = useMemo(() => {
    const map = new Map();
    for (const task of tasks) {
      if (isUnassigned(task)) {
        map.set("unassigned", "Unassigned");
      } else {
        map.set(task.assigneeEmail.toLowerCase(), task.assigneeName || task.assigneeEmail);
      }
    }
    for (const person of allAttendees) {
      if (!map.has(person.email)) map.set(person.email, person.name);
    }
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [allAttendees, tasks]);

  const visibleTasks = useMemo(() => {
    const filtered = tasks.filter((task) => {
      const label = task.text || task.name || "";
      const stage = taskStage(task);
      const priority = task.priority || "Medium";
      const matchesSearch = `${label} ${task.assigneeName || ""} ${task.assigneeEmail || ""} ${task.meeting?.title || ""}`
        .toLowerCase()
        .includes(search.toLowerCase());
      const matchesPerson =
        !personFilter ||
        (personFilter === "unassigned"
          ? isUnassigned(task)
          : (task.assigneeEmail || "").toLowerCase() === personFilter);
      const matchesStatus = !statusFilter || stage === statusFilter;
      const matchesMeeting =
        !meetingFilter || String(task.meeting?.id || task.meeting?._id || "") === meetingFilter;
      const matchesPriority = !priorityFilter || priority === priorityFilter;
      return matchesSearch && matchesPerson && matchesStatus && matchesMeeting && matchesPriority;
    });

    const stageRank = { in_review: 0, todo: 1, done: 2 };
    return [...filtered].sort((a, b) => {
      if (sortBy === "review_first") {
        const sr = stageRank[taskStage(a)] - stageRank[taskStage(b)];
        if (sr !== 0) return sr;
        const uDiff = Number(isUnassigned(b)) - Number(isUnassigned(a));
        if (uDiff !== 0) return uDiff;
      } else if (sortBy === "unassigned") {
        const diff = Number(isUnassigned(b)) - Number(isUnassigned(a));
        if (diff !== 0) return diff;
        const sr = stageRank[taskStage(a)] - stageRank[taskStage(b)];
        if (sr !== 0) return sr;
      } else if (sortBy === "priority") {
        const pa = PRIORITY_ORDER[a.priority || "Medium"] ?? 1;
        const pb = PRIORITY_ORDER[b.priority || "Medium"] ?? 1;
        if (pa !== pb) return pa - pb;
      } else if (sortBy === "due") {
        const da = (a.due || "zzzz").toLowerCase();
        const db = (b.due || "zzzz").toLowerCase();
        if (da !== db) return da.localeCompare(db);
      }
      return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
    });
  }, [meetingFilter, personFilter, priorityFilter, search, sortBy, statusFilter, tasks]);

  const totalCount = tasks.length;
  const doneCount = tasks.filter((t) => taskStage(t) === "done").length;
  const inReviewCount = tasks.filter((t) => taskStage(t) === "in_review").length;
  const todoCount = tasks.filter((t) => taskStage(t) === "todo").length;
  const unassignedCount = tasks.filter((t) => isUnassigned(t) && taskStage(t) !== "done").length;
  const progressPct = totalCount ? Math.round((doneCount / totalCount) * 100) : 0;

  const hasFilters = Boolean(
    search || personFilter || statusFilter || meetingFilter || priorityFilter,
  );

  function clearFilters() {
    setSearch("");
    setPersonFilter("");
    setStatusFilter("");
    setMeetingFilter("");
    setPriorityFilter("");
  }

  function openCreateModal() {
    setEditingTask(null);
    setFormText("");
    setFormMeetingId(meetingFilter || meetings[0]?.id || "");
    setFormAssigneeEmail("");
    setFormDue("");
    setFormPriority("Medium");
    setFormStatus("todo");
    setModalOpen(true);
  }

  function openEditModal(task) {
    setEditingTask(task);
    setFormText(task.text || task.name || "");
    setFormMeetingId(String(task.meeting?.id || task.meeting?._id || ""));
    setFormAssigneeEmail((task.assigneeEmail || "").toLowerCase());
    setFormDue(toDateInputValue(task.due));
    setFormPriority(task.priority || "Medium");
    setFormStatus(taskStage(task));
    setModalOpen(true);
  }

  function closeModal() {
    setModalOpen(false);
    setEditingTask(null);
  }

  function openProofModal(task, targetStatus) {
    setProofTargetStatus(targetStatus);
    setProofTask(task);
  }

  async function patchTask(taskId, body, successMsg) {
    setSavingId(taskId);
    setError("");
    try {
      const result = await apiRequest(`/tasks/${taskId}`, {
        method: "PATCH",
        body,
      });
      setTasks((current) => current.map((t) => (t.id === taskId ? result.task : t)));
      if (successMsg) showToast(successMsg);
    } catch (requestError) {
      setError(requestError.message || "Unable to update task.");
    } finally {
      setSavingId("");
    }
  }

  async function handleReassign(task, selectedEmail) {
    const options = attendeeOptionsForTask(task, allAttendees);
    const matched = options.find((p) => p.email.toLowerCase() === selectedEmail.toLowerCase());
    await patchTask(
      task.id,
      {
        assigneeEmail: matched ? matched.email : null,
        assigneeName: matched ? matched.name : "unassigned",
      },
      matched ? `Assigned to ${matched.name}` : "Marked unassigned",
    );
  }

  async function handleSubmitProof(proofPayload) {
    if (!proofTask) return;
    setProofSubmitting(true);
    setError("");
    try {
      const result = await apiRequest(`/tasks/${proofTask.id}`, {
        method: "PATCH",
        body: proofPayload,
      });
      setTasks((current) =>
        current.map((t) => (t.id === proofTask.id ? result.task : t)),
      );
      setProofTask(null);
      showToast(
        proofPayload.status === "in_review"
          ? "Submitted for manager/admin review"
          : "Proof saved & task approved as done",
      );
    } catch (requestError) {
      setError(requestError.message || "Unable to submit proof.");
    } finally {
      setProofSubmitting(false);
    }
  }

  async function handleApproveTask(task) {
    await patchTask(task.id, { status: "done" }, "Task approved & marked done");
  }

  async function handleReopenTask(task) {
    await patchTask(task.id, { status: "todo" }, "Task reopened");
  }

  async function handleRequestChanges(event) {
    event.preventDefault();
    if (!changesTask) return;
    setChangesSubmitting(true);
    setError("");
    try {
      const result = await apiRequest(`/tasks/${changesTask.id}`, {
        method: "PATCH",
        body: {
          status: "todo",
          reviewNote: changesNote.trim(),
        },
      });
      setTasks((current) =>
        current.map((t) => (t.id === changesTask.id ? result.task : t)),
      );
      setChangesTask(null);
      setChangesNote("");
      showToast("Sent back with feedback");
    } catch (requestError) {
      setError(requestError.message || "Unable to send feedback.");
    } finally {
      setChangesSubmitting(false);
    }
  }

  async function handleSaveModal(event) {
    event.preventDefault();
    const trimmed = formText.trim();
    if (!trimmed) return;

    if (editingTask && formStatus === "done" && taskStage(editingTask) !== "done") {
      const hasExistingProof =
        Boolean((editingTask.completionNote || "").trim().length >= 5) ||
        Boolean(editingTask.proofLinks?.length);
      if (!hasExistingProof) {
        closeModal();
        openProofModal(editingTask, "done");
        return;
      }
    }

    setSubmitting(true);
    setError("");

    const selectedMeeting = meetings.find((m) => m.id === formMeetingId);
    const candidatePeople = attendeeOptionsForTask(
      { meeting: selectedMeeting, assigneeEmail: formAssigneeEmail },
      allAttendees,
    );
    const matched = candidatePeople.find(
      (p) => p.email.toLowerCase() === formAssigneeEmail.toLowerCase(),
    );

    const payload = {
      text: trimmed,
      assigneeEmail: matched ? matched.email : null,
      assigneeName: matched ? matched.name : "unassigned",
      due: formDue
        ? formDue.trim()
        : editingTask && editingTask.due && !toDateInputValue(editingTask.due)
          ? editingTask.due
          : null,
      priority: formPriority,
      status: formStatus,
    };

    try {
      if (editingTask) {
        const result = await apiRequest(`/tasks/${editingTask.id}`, {
          method: "PATCH",
          body: payload,
        });
        setTasks((current) =>
          current.map((t) => (t.id === editingTask.id ? result.task : t)),
        );
        showToast("Task updated");
      } else {
        const endpoint = formMeetingId ? `/meetings/${formMeetingId}/tasks` : "/tasks";
        const result = await apiRequest(endpoint, {
          method: "POST",
          body: formMeetingId ? payload : { ...payload, name: trimmed },
        });
        setTasks((current) => [result.task, ...current]);
        showToast("Task created");
      }
      closeModal();
    } catch (requestError) {
      setError(requestError.message || "Unable to save task.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(task) {
    if (!window.confirm(`Delete task "${task.text || task.name}"?`)) return;
    setSavingId(task.id);
    setError("");
    try {
      await apiRequest(`/tasks/${task.id}`, { method: "DELETE" });
      setTasks((current) => current.filter((t) => t.id !== task.id));
      showToast("Task deleted");
    } catch (requestError) {
      setError(requestError.message || "Unable to delete task.");
    } finally {
      setSavingId("");
    }
  }

  async function handleCopyTask(task) {
    const label = task.text || task.name;
    const owner = isUnassigned(task) ? "Unassigned" : task.assigneeName;
    const parts = [
      label,
      `Assignee: ${owner}`,
      task.due ? `Due: ${formatDueLabel(task.due)}` : null,
      task.meeting?.title ? `Meeting: ${task.meeting.title}` : null,
    ].filter(Boolean);
    try {
      await navigator.clipboard.writeText(parts.join(" | "));
      showToast("Copied to clipboard");
    } catch {
      setError("Clipboard access was blocked by your browser.");
    }
  }

  const modalAttendees = useMemo(() => {
    const selectedMeeting = meetings.find((m) => m.id === formMeetingId);
    return attendeeOptionsForTask(
      { meeting: selectedMeeting, assigneeEmail: formAssigneeEmail },
      allAttendees,
    );
  }, [allAttendees, formAssigneeEmail, formMeetingId, meetings]);

  return (
    <div className="mx-auto max-w-7xl px-6 py-10">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-bold text-slate-900">
            {canManage ? "Tasks & Proof Review" : "My Tasks"}
          </h1>
          <p className="mt-1 text-slate-500">
            {canManage
              ? "Assign tasks, review submitted proof links, and approve completed work."
              : "Submit proof links or notes for review — your manager or admin approves completion."}
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={openCreateModal}
            className="rounded-md bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950 shadow-sm transition hover:bg-amber-400"
          >
            + New task
          </button>
        )}
      </div>

      {/* Stats strip */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">To do</p>
          <p className="mt-1 font-serif text-3xl font-bold text-slate-900">{todoCount}</p>
          {canManage && unassignedCount > 0 && (
            <p className="mt-1 text-xs font-semibold text-amber-800">{unassignedCount} unassigned</p>
          )}
        </div>
        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === "in_review" ? "" : "in_review")}
          className={`rounded-xl border p-4 text-left shadow-sm transition ${
            inReviewCount > 0
              ? "border-blue-300 bg-blue-50 hover:bg-blue-100/70"
              : "border-slate-200 bg-white hover:bg-slate-50"
          }`}
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">In Review</p>
          <p className="mt-1 font-serif text-3xl font-bold text-blue-900">{inReviewCount}</p>
          <p className="mt-1 text-xs text-blue-700">
            {canManage ? "Click to review waiting proof" : "Pending manager approval"}
          </p>
        </button>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">Approved Done</p>
          <div className="mt-1 flex items-baseline justify-between">
            <p className="font-serif text-3xl font-bold text-emerald-800">{doneCount}</p>
            <span className="text-xs font-semibold text-emerald-700">{progressPct}%</span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-emerald-100">
            <div
              className="h-full bg-emerald-600 transition-all"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Total tasks</p>
          <p className="mt-1 font-serif text-3xl font-bold text-slate-900">{totalCount}</p>
        </div>
      </div>

      {error && (
        <p role="alert" className="mt-4 rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {toast && (
        <p role="status" className="mt-4 rounded-md bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-800">
          {toast}
        </p>
      )}

      {/* Filter & sort bar */}
      <div className="mt-6 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <input
            type="search"
            aria-label="Search tasks"
            placeholder="Search tasks..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className={filterField}
          />
          <select
            aria-label="Filter by person"
            value={personFilter}
            onChange={(event) => setPersonFilter(event.target.value)}
            className={filterField}
          >
            <option value="">All people</option>
            {peopleFilterOptions.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className={filterField}
          >
            <option value="">All statuses</option>
            <option value="todo">To do</option>
            <option value="in_review">In Review</option>
            <option value="done">Approved Done</option>
          </select>
          <select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(event) => setPriorityFilter(event.target.value)}
            className={filterField}
          >
            <option value="">All priorities</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>
          <select
            aria-label="Filter by meeting"
            value={meetingFilter}
            onChange={(event) => setMeetingFilter(event.target.value)}
            className={filterField}
          >
            <option value="">All meetings</option>
            {meetings.map((meeting) => (
              <option key={meeting.id} value={meeting.id}>
                {meeting.title}
              </option>
            ))}
          </select>
          <select
            aria-label="Sort tasks"
            value={sortBy}
            onChange={(event) => setSortBy(event.target.value)}
            className={filterField}
          >
            <option value="review_first">Sort: In Review first</option>
            <option value="unassigned">Sort: Unassigned first</option>
            <option value="newest">Sort: Newest</option>
            <option value="priority">Sort: Priority</option>
            <option value="due">Sort: Due date</option>
          </select>
        </div>
        {hasFilters && (
          <div className="mt-3 flex justify-end">
            <button
              type="button"
              onClick={clearFilters}
              className="text-xs font-semibold text-amber-700 hover:underline"
            >
              Clear filters
            </button>
          </div>
        )}
      </div>

      {/* Task Cards Grid */}
      {loading ? (
        <div role="status" className="mt-6 rounded-xl bg-white p-12 text-center text-sm text-slate-500 shadow-sm">
          Loading tasks...
        </div>
      ) : visibleTasks.length ? (
        <div className="mt-6 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {visibleTasks.map((task) => {
            const stage = taskStage(task);
            const done = stage === "done";
            const inReview = stage === "in_review";
            const unassigned = isUnassigned(task);
            const priority = task.priority || "Medium";
            const busy = savingId === task.id;
            const meetingRefId = task.meeting?.id || task.meeting?._id;
            const options = attendeeOptionsForTask(task, allAttendees);

            return (
              <article
                key={task.id}
                className={`flex flex-col justify-between rounded-xl border p-5 shadow-sm transition ${
                  done
                    ? "border-emerald-200 bg-emerald-50/40"
                    : inReview
                      ? "border-blue-300 bg-blue-50/50"
                      : unassigned
                        ? "border-amber-300 bg-amber-50/70"
                        : "border-slate-200 bg-white hover:shadow-md"
                } ${busy ? "opacity-70" : ""}`}
              >
                <div>
                  {/* Badges row */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                          done
                            ? "border-emerald-300 bg-emerald-100 text-emerald-800"
                            : inReview
                              ? "border-blue-300 bg-blue-100 text-blue-800"
                              : "border-slate-300 bg-white text-slate-700"
                        }`}
                      >
                        {done ? "✓ Approved Done" : inReview ? "🔎 In Review" : "To do"}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${PRIORITY_STYLES[priority] || PRIORITY_STYLES.Medium}`}
                      >
                        {priority}
                      </span>
                      {unassigned && !done && (
                        <span className="rounded-full border border-amber-400 bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                          Unassigned
                        </span>
                      )}
                    </div>
                    {task.sourceTimestamp && (
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-600">
                        {task.sourceTimestamp}
                      </span>
                    )}
                  </div>

                  {/* Task description */}
                  <h2
                    className={`mt-3 text-base font-semibold leading-snug ${
                      done ? "text-slate-500 line-through" : "text-slate-900"
                    }`}
                  >
                    {task.text || task.name}
                  </h2>

                  {/* Meta info */}
                  <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                    {meetingRefId ? (
                      <Link
                        to={canManage ? `/meetings/${meetingRefId}/review` : `/meetings/${meetingRefId}`}
                        className="font-medium text-slate-700 hover:text-amber-700 hover:underline"
                      >
                        📅 {task.meeting.title}
                      </Link>
                    ) : (
                      <span className="text-slate-400">Standalone task</span>
                    )}
                    {task.due && (
                      <span className="font-medium text-slate-700">
                        ⏰ Due: {formatDueLabel(task.due)}
                      </span>
                    )}
                  </div>

                  {/* Assign / Reassign inline control */}
                  {canManage ? (
                    <div className="mt-4">
                      <label
                        htmlFor={`assign-${task.id}`}
                        className="mb-1 flex items-center gap-2 text-xs font-semibold text-slate-600"
                      >
                        {!unassigned && (
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-900 text-[10px] font-bold text-amber-300">
                            {initialsOf(task.assigneeName)}
                          </span>
                        )}
                        Assigned to
                      </label>
                      <select
                        id={`assign-${task.id}`}
                        value={(task.assigneeEmail || "").toLowerCase()}
                        disabled={busy}
                        onChange={(event) => handleReassign(task, event.target.value)}
                        className={`w-full rounded-md border px-3 py-2 text-sm outline-none focus:border-amber-500 ${
                          unassigned && !done
                            ? "border-amber-400 bg-white font-semibold text-amber-900"
                            : "border-slate-300 bg-white text-slate-800"
                        }`}
                      >
                        <option value="">Unassigned</option>
                        {options.map((person) => (
                          <option key={person.email} value={person.email.toLowerCase()}>
                            {person.name} ({person.email})
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <div className="mt-4 flex items-center gap-2 text-xs text-slate-600">
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-900 text-[10px] font-bold text-amber-300">
                        {initialsOf(task.assigneeName)}
                      </span>
                      <span>Assigned to you ({task.assigneeName})</span>
                    </div>
                  )}

                  {/* Proof & Feedback Display */}
                  <ProofPreview task={task} />
                </div>

                {/* Card actions */}
                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    {canManage ? (
                      inReview ? (
                        <>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleApproveTask(task)}
                            className="rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                          >
                            Approve &amp; Done
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              setChangesTask(task);
                              setChangesNote("");
                            }}
                            className="rounded-md border border-amber-400 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-60"
                          >
                            Request changes
                          </button>
                        </>
                      ) : done ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleReopenTask(task)}
                          className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                        >
                          Reopen
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => openProofModal(task, "done")}
                          className="rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                        >
                          Submit &amp; Mark Done
                        </button>
                      )
                    ) : done ? (
                      <span className="text-xs font-semibold text-emerald-700">
                        Verified &amp; approved
                      </span>
                    ) : inReview ? (
                      <button
                        type="button"
                        onClick={() => openProofModal(task, "in_review")}
                        className="rounded-md border border-blue-300 bg-white px-3 py-1.5 text-xs font-semibold text-blue-800 hover:bg-blue-50"
                      >
                        Update proof
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openProofModal(task, "in_review")}
                        className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                      >
                        Submit for review
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-3 text-xs font-semibold">
                    {canManage && done && (
                      <button
                        type="button"
                        onClick={() => openProofModal(task, "done")}
                        className="text-emerald-700 hover:underline"
                      >
                        Edit proof
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleCopyTask(task)}
                      className="text-slate-600 hover:text-slate-900 hover:underline"
                    >
                      Copy
                    </button>
                    {canManage && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEditModal(task)}
                          className="text-amber-700 hover:underline"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleDelete(task)}
                          className="text-red-600 hover:underline disabled:opacity-60"
                        >
                          Delete
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="mt-6 rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center shadow-sm">
          <p className="font-serif text-xl font-bold text-slate-800">
            {tasks.length ? "No tasks match these filters" : "No tasks yet"}
          </p>
          <p className="mt-2 text-sm text-slate-500">
            {tasks.length
              ? "Try clearing your search or filters."
              : "Upload a meeting recording or create a task manually to get started."}
          </p>
          {canManage && (
            <button
              type="button"
              onClick={openCreateModal}
              className="mt-4 rounded-md bg-amber-500 px-5 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-400"
            >
              + New task
            </button>
          )}
        </div>
      )}

      {/* Create / Edit Task Modal */}
      <Modal
        open={modalOpen}
        title={editingTask ? "Edit task" : "Create new task"}
        onClose={closeModal}
      >
        <form onSubmit={handleSaveModal} className="space-y-4">
          <div>
            <label htmlFor="modal-task-text" className="mb-1 block text-sm font-semibold text-slate-700">
              Task description *
            </label>
            <textarea
              id="modal-task-text"
              rows={3}
              required
              maxLength={500}
              value={formText}
              onChange={(event) => setFormText(event.target.value)}
              placeholder="What needs to be done?"
              className={field}
            />
          </div>

          {!editingTask && (
            <div>
              <label htmlFor="modal-task-meeting" className="mb-1 block text-sm font-semibold text-slate-700">
                Meeting (optional)
              </label>
              <select
                id="modal-task-meeting"
                value={formMeetingId}
                onChange={(event) => setFormMeetingId(event.target.value)}
                className={field}
              >
                <option value="">No meeting (standalone)</option>
                {meetings.map((meeting) => (
                  <option key={meeting.id} value={meeting.id}>
                    {meeting.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label htmlFor="modal-task-assignee" className="mb-1 block text-sm font-semibold text-slate-700">
              Assign to
            </label>
            <select
              id="modal-task-assignee"
              value={formAssigneeEmail}
              onChange={(event) => setFormAssigneeEmail(event.target.value)}
              className={field}
            >
              <option value="">Unassigned</option>
              {modalAttendees.map((person) => (
                <option key={person.email} value={person.email.toLowerCase()}>
                  {person.name} ({person.email})
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="modal-task-due" className="mb-1 block text-sm font-semibold text-slate-700">
                Due date
              </label>
              <input
                id="modal-task-due"
                type="date"
                value={formDue}
                onChange={(event) => setFormDue(event.target.value)}
                className={field}
              />
              {editingTask?.due && !toDateInputValue(editingTask.due) && !formDue && (
                <p className="mt-1 text-[11px] text-amber-800">
                  AI noted: &ldquo;{editingTask.due}&rdquo; — pick a date to replace.
                </p>
              )}
            </div>
            <div>
              <label htmlFor="modal-task-priority" className="mb-1 block text-sm font-semibold text-slate-700">
                Priority
              </label>
              <select
                id="modal-task-priority"
                value={formPriority}
                onChange={(event) => setFormPriority(event.target.value)}
                className={field}
              >
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
            <div>
              <label htmlFor="modal-task-status" className="mb-1 block text-sm font-semibold text-slate-700">
                Status
              </label>
              <select
                id="modal-task-status"
                value={formStatus}
                onChange={(event) => setFormStatus(event.target.value)}
                className={field}
              >
                <option value="todo">To do</option>
                {editingTask && <option value="in_review">In Review</option>}
                {editingTask && <option value="done">Approved Done</option>}
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={closeModal}
              className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-md bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-60"
            >
              {submitting ? "Saving..." : editingTask ? "Save changes" : "Create task"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Proof Submission / Edit Modal */}
      <CompleteTaskModal
        task={proofTask}
        targetStatus={proofTargetStatus}
        submitting={proofSubmitting}
        onSubmit={handleSubmitProof}
        onClose={() => setProofTask(null)}
      />

      {/* Request Changes Modal (Admin/Manager) */}
      <Modal
        open={Boolean(changesTask)}
        title="Request Changes"
        onClose={() => {
          setChangesTask(null);
          setChangesNote("");
        }}
      >
        <form onSubmit={handleRequestChanges} className="space-y-4">
          <p className="text-sm text-slate-600">
            Send <strong>{changesTask?.text || changesTask?.name}</strong> back to{" "}
            <strong>To do</strong> with feedback for{" "}
            <strong>{changesTask?.assigneeName || "the assignee"}</strong>.
          </p>
          <textarea
            rows={3}
            maxLength={500}
            required
            value={changesNote}
            onChange={(e) => setChangesNote(e.target.value)}
            placeholder="Explain what needs to be fixed or added..."
            className={field}
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setChangesTask(null);
                setChangesNote("");
              }}
              className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={changesSubmitting}
              className="rounded-md bg-amber-500 px-5 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-60"
            >
              {changesSubmitting ? "Sending..." : "Send back with feedback"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default Tasks;
