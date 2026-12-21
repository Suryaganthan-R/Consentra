"use client";

import {
  createTable,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useMemo, useOptimistic, useState, useTransition } from "react";
import { toast } from "sonner";
import { updateTaskAction } from "@/app/_actions/work";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/card";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/dates";
import {
  PRIORITY_LABELS,
  STATUS_LABELS,
  TASK_PRIORITIES,
  TASK_STATUSES,
  type TaskPriority,
  type TaskStatus,
} from "@/lib/tasks";
import { NewTask } from "./new-task";

export type BoardTask = {
  id: string;
  title: string;
  priority: TaskPriority;
  status: TaskStatus;
  assigneeId: string | null;
  dueDate: string | null;
};
export type Person = { id: string; name: string };

const control = "h-9 rounded-control border border-line-strong bg-surface px-2 text-sm";

function Due({ task, today }: { task: BoardTask; today: string }) {
  if (!task.dueDate) return <span className="text-muted">No date</span>;
  const late = task.status !== "done" && task.dueDate < today;
  return (
    <span className={late ? "text-danger" : "text-muted"}>
      {late ? "Overdue: " : ""}
      {formatDate(task.dueDate)}
    </span>
  );
}

function StatusSelect(props: {
  task: BoardTask;
  disabled: boolean;
  onChange: (status: TaskStatus) => void;
}) {
  return (
    <select
      aria-label={`Status of ${props.task.title}`}
      className={control}
      value={props.task.status}
      disabled={props.disabled}
      onChange={(e) => props.onChange(e.target.value as TaskStatus)}
    >
      {TASK_STATUSES.map((s) => (
        <option key={s} value={s}>
          {STATUS_LABELS[s]}
        </option>
      ))}
    </select>
  );
}

export function TaskBoard({
  slug,
  tasks,
  members,
  editable,
  today,
}: {
  slug: string;
  tasks: BoardTask[];
  members: Person[];
  editable: boolean;
  today: string;
}) {
  const [view, setView] = useState<"list" | "board">("list");
  const [search, setSearch] = useState("");
  const [priority, setPriority] = useState("");
  const [assignee, setAssignee] = useState("");
  const [sorting, setSorting] = useState<SortingState>([]);
  const [, start] = useTransition();
  const [optimistic, move] = useOptimistic(
    tasks,
    (current, change: { id: string; status: TaskStatus }) =>
      current.map((t) => (t.id === change.id ? { ...t, status: change.status } : t)),
  );

  const setStatus = (id: string, status: TaskStatus) => {
    if (tasks.find((t) => t.id === id)?.status === status) return;
    start(async () => {
      move({ id, status });
      const result = await updateTaskAction(slug, id, { status });
      if (!result.ok) toast.error(result.message);
      else if (status === "done") toast.success("Task done");
    });
  };

  const names = useMemo(() => new Map(members.map((m) => [m.id, m.name])), [members]);
  const shown = optimistic.filter(
    (t) =>
      t.title.toLowerCase().includes(search.toLowerCase()) &&
      (!priority || t.priority === priority) &&
      (!assignee || (assignee === "none" ? !t.assigneeId : t.assigneeId === assignee)),
  );

  const columns: ColumnDef<BoardTask>[] = [
    {
      accessorKey: "title",
      header: "Task",
      cell: ({ row }) => (
        <Link href={`/o/${slug}/tasks/${row.original.id}`} className="link">
          {row.original.title}
        </Link>
      ),
    },
    {
      id: "priority",
      accessorFn: (t) => TASK_PRIORITIES.indexOf(t.priority),
      header: "Priority",
      cell: ({ row }) => PRIORITY_LABELS[row.original.priority],
    },
    {
      id: "assignee",
      accessorFn: (t) => names.get(t.assigneeId ?? "") ?? "",
      header: "Assignee",
      cell: ({ row }) => names.get(row.original.assigneeId ?? "") ?? "Unassigned",
    },
    {
      id: "due",
      accessorFn: (t) => t.dueDate ?? "9999",
      header: "Due",
      cell: ({ row }) => <Due task={row.original} today={today} />,
    },
    {
      id: "status",
      accessorFn: (t) => TASK_STATUSES.indexOf(t.status),
      header: "Status",
      cell: ({ row }) => (
        <StatusSelect
          task={row.original}
          disabled={!editable}
          onChange={(s) => setStatus(row.original.id, s)}
        />
      ),
    },
  ];
  // A new table per render from TanStack's core. The long-lived instance of useReactTable is
  // mutable, which React cannot memoise safely.
  const table = createTable<BoardTask>({
    data: shown,
    columns,
    state: {},
    onStateChange: () => {},
    onSortingChange: setSorting,
    renderFallbackValue: null,
    getRowId: (t) => t.id,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });
  table.setOptions((options) => ({ ...options, state: { ...table.initialState, sorting } }));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="search"
          aria-label="Search tasks"
          placeholder="Search tasks"
          className={cn(control, "min-w-0 flex-1")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          aria-label="Filter by priority"
          className={control}
          value={priority}
          onChange={(e) => setPriority(e.target.value)}
        >
          <option value="">Any priority</option>
          {TASK_PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {PRIORITY_LABELS[p]}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by assignee"
          className={control}
          value={assignee}
          onChange={(e) => setAssignee(e.target.value)}
        >
          <option value="">Anyone</option>
          <option value="none">Unassigned</option>
          {members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
        <div role="group" aria-label="View" className="flex gap-1">
          {(["list", "board"] as const).map((v) => (
            <Button
              key={v}
              size="sm"
              variant={view === v ? "primary" : "secondary"}
              aria-pressed={view === v}
              onClick={() => setView(v)}
            >
              {v === "list" ? "List" : "Board"}
            </Button>
          ))}
        </div>
        {editable ? <NewTask slug={slug} members={members} /> : null}
      </div>

      {tasks.length === 0 ? (
        <EmptyState
          title="No tasks yet"
          description="Finish the readiness assessment to get a task plan, or add a task yourself."
        >
          <Link href={`/o/${slug}/assessment`} className="link text-sm text-accent-text">
            Go to the assessment
          </Link>
        </EmptyState>
      ) : shown.length === 0 ? (
        <EmptyState title="Nothing matches" description="Change the search or filters." />
      ) : view === "list" ? (
        <div className="overflow-x-auto rounded-card border border-line bg-surface">
          <table className="w-full min-w-160 text-left text-sm">
            <thead className="border-b border-line text-muted">
              {table.getHeaderGroups().map((group) => (
                <tr key={group.id}>
                  {group.headers.map((header) => {
                    const sorted = header.column.getIsSorted();
                    return (
                      <th
                        key={header.id}
                        aria-sort={
                          sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : "none"
                        }
                        className="px-4 py-2 font-medium"
                      >
                        <button type="button" onClick={header.column.getToggleSortingHandler()}>
                          {flexRender(header.column.columnDef.header, header.getContext())}
                          <span aria-hidden>
                            {sorted === "asc" ? " ↑" : sorted === "desc" ? " ↓" : ""}
                          </span>
                        </button>
                      </th>
                    );
                  })}
                </tr>
              ))}
            </thead>
            <tbody>
              {table.getRowModel().rows.map((row) => (
                <tr
                  key={row.id}
                  className="border-b border-line transition-colors last:border-0 hover:bg-raised"
                >
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id} className="px-4 py-2">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          {TASK_STATUSES.map((status) => {
            const column = shown.filter((t) => t.status === status);
            return (
              <section
                key={status}
                aria-label={STATUS_LABELS[status]}
                className="rounded-card border border-line p-3"
                onDragOver={(e) => editable && e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const id = e.dataTransfer.getData("text/plain");
                  if (editable && tasks.some((t) => t.id === id)) setStatus(id, status);
                }}
              >
                <h2 className="mb-3 text-sm font-semibold">
                  {STATUS_LABELS[status]}{" "}
                  <span className="font-mono text-muted">{column.length}</span>
                </h2>
                <ul className="flex min-h-16 flex-col gap-2">
                  <AnimatePresence initial={false}>
                    {column.map((task) => (
                      <motion.li
                        key={task.id}
                        layout
                        layoutId={task.id}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                      >
                        <div
                          draggable={editable}
                          onDragStart={(e) => e.dataTransfer.setData("text/plain", task.id)}
                          className="flex flex-col gap-2 rounded-control border border-line bg-surface p-3 text-sm"
                        >
                          <Link href={`/o/${slug}/tasks/${task.id}`} className="link self-start">
                            {task.title}
                          </Link>
                          <p className="text-xs">
                            {PRIORITY_LABELS[task.priority]} ·{" "}
                            {names.get(task.assigneeId ?? "") ?? "Unassigned"} ·{" "}
                            <Due task={task} today={today} />
                          </p>
                          <StatusSelect
                            task={task}
                            disabled={!editable}
                            onChange={(s) => setStatus(task.id, s)}
                          />
                        </div>
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
