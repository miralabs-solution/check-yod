"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowLeft,
  Copy,
  Check,
  Download,
  ExternalLink,
  Power,
  RotateCcw,
  Search,
  MessageSquareText,
  History,
  Table2,
  Smile,
  Pencil,
  Save,
  X,
  Plus,
  EyeOff,
  Eye,
} from "lucide-react";
import {
  calculateEventTableSummary,
  calculateTables,
  formatAnnouncementMessage,
  formatEventDate,
  formatFollowUpMessage,
  formatSummaryMessage,
} from "@nab-toh/core";
import type {
  EventGroupSummaryRow,
  EventRow,
  FeedbackRow,
  HeadcountReportRow,
} from "@nab-toh/db";
import {
  createEventGroupAction,
  revertReportAction,
  staffQuickEditHeadcountAction,
  toggleEventStatusAction,
  updateEventGroupAction,
} from "../../actions";

type TabKey = "groups" | "line" | "audit" | "feedback";
type GroupFilter = "all" | "silent" | "active" | "hidden";

interface Props {
  event: EventRow;
  summaries: EventGroupSummaryRow[];
  auditLogs: HeadcountReportRow[];
  feedbacks: FeedbackRow[];
  baseUrl: string;
}

function formatThaiDateTime(iso: string) {
  return new Intl.DateTimeFormat("th-TH", {
    timeZone: "Asia/Bangkok",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function EventDashboardClient({
  event,
  summaries,
  auditLogs,
  feedbacks,
  baseUrl,
}: Props) {
  const unit = event.group_unit_label?.trim() || "กลุ่ม";

  const [activeTab, setActiveTab] = useState<TabKey>("groups");
  const [filter, setFilter] = useState<GroupFilter>("all");
  const [search, setSearch] = useState("");
  const [newGroupLabel, setNewGroupLabel] = useState("");

  const [quickValues, setQuickValues] = useState<Record<string, string>>({});
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [groupLabelDraft, setGroupLabelDraft] = useState("");
  const [repNameDraft, setRepNameDraft] = useState("");
  const [repContactDraft, setRepContactDraft] = useState("");

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [selectedFollowUpGroupId, setSelectedFollowUpGroupId] = useState<string>(
    summaries.find((s) => s.is_active)?.event_group_id ?? summaries[0]?.event_group_id ?? ""
  );
  const [isPending, startTransition] = useTransition();

  const activeSummaries = useMemo(
    () => summaries.filter((s) => s.is_active),
    [summaries]
  );

  const hiddenCount = summaries.length - activeSummaries.length;

  const groupMap = useMemo(() => {
    const map = new Map<string, EventGroupSummaryRow>();
    for (const s of summaries) {
      map.set(s.event_group_id, s);
    }
    return map;
  }, [summaries]);

  const overview = useMemo(
    () =>
      calculateEventTableSummary(
        activeSummaries.map((s) => s.current_headcount),
        event.seats_per_table
      ),
    [activeSummaries, event.seats_per_table]
  );

  const latestReportIdByGroup = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of summaries) {
      if (s.latest_report_id) {
        map.set(s.event_group_id, s.latest_report_id);
      }
    }
    return map;
  }, [summaries]);

  const filteredSummaries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return summaries.filter((row) => {
      if (filter === "hidden") {
        if (row.is_active) return false;
      } else {
        if (!row.is_active) return false;
        if (filter === "silent" && row.current_headcount > 0) return false;
        if (filter === "active" && row.current_headcount === 0) return false;
      }

      if (q) {
        const hay = `${row.code} ${row.label} ${row.rep_name ?? ""} ${row.rep_contact ?? ""} ${row.latest_note ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [summaries, filter, search]);

  async function copyText(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      toast.success("คัดลอกข้อความแล้ว");
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      toast.error("ไม่สามารถคัดลอกข้อความอัตโนมัติได้ กรุณาคัดลอกจากกล่องข้อความ");
    }
  }

  function handleQuickSave(row: EventGroupSummaryRow) {
    const raw = quickValues[row.event_group_id];
    if (raw === undefined || raw.trim() === "") return;
    const parsed = Number(raw);
    if (!Number.isInteger(parsed) || parsed < 0) {
      toast.error("กรุณากรอกจำนวนคนเป็นตัวเลขจำนวนเต็มตั้งแต่ 0 ขึ้นไป");
      return;
    }
    if (parsed === row.current_headcount) return;

    startTransition(async () => {
      const res = await staffQuickEditHeadcountAction({
        eventId: event.id,
        eventGroupId: row.event_group_id,
        newTotal: parsed,
      });
      if (!res.ok) {
        toast.error(res.error ?? "บันทึกยอดไม่สำเร็จ");
      } else {
        setQuickValues((prev) => {
          const next = { ...prev };
          delete next[row.event_group_id];
          return next;
        });
        toast.success(`อัปเดตยอด ${row.label} เป็น ${parsed} คนเรียบร้อยแล้ว`);
      }
    });
  }

  function handleAddEventGroup(e: React.FormEvent) {
    e.preventDefault();
    const label = newGroupLabel.trim();
    if (!label) return;

    startTransition(async () => {
      const res = await createEventGroupAction({
        eventId: event.id,
        label,
      });
      if (!res.ok) {
        toast.error(res.error ?? "เพิ่มกลุ่มไม่สำเร็จ");
      } else {
        setNewGroupLabel("");
        toast.success(`เพิ่ม "${label}" เฉพาะงานนี้เรียบร้อยแล้ว`);
      }
    });
  }

  function handleSaveGroupInfo(groupId: string) {
    if (!groupLabelDraft.trim()) {
      toast.error(`กรุณาระบุชื่อ${unit}`);
      return;
    }

    startTransition(async () => {
      const res = await updateEventGroupAction({
        id: groupId,
        eventId: event.id,
        label: groupLabelDraft.trim(),
        repName: repNameDraft,
        repContact: repContactDraft,
      });
      if (!res.ok) {
        toast.error(res.error ?? "บันทึกข้อมูลไม่สำเร็จ");
      } else {
        setEditingGroupId(null);
        toast.success("อัปเดตข้อมูลกลุ่มเรียบร้อยแล้ว");
      }
    });
  }

  function handleToggleGroupActive(row: EventGroupSummaryRow) {
    const nextActive = !row.is_active;
    startTransition(async () => {
      const res = await updateEventGroupAction({
        id: row.event_group_id,
        eventId: event.id,
        isActive: nextActive,
      });
      if (!res.ok) {
        toast.error(res.error ?? "เปลี่ยนสถานะกลุ่มไม่สำเร็จ");
      } else {
        toast.success(
          nextActive
            ? `แสดง "${row.label}" กลับในงานนี้แล้ว`
            : `ซ่อน "${row.label}" ออกจากหน้าฟอร์มสมาชิกแล้ว`
        );
      }
    });
  }

  function handleRevert(report: HeadcountReportRow) {
    const grpLabel = groupMap.get(report.event_group_id)?.label ?? unit;
    startTransition(async () => {
      const res = await revertReportAction(event.id, report.id);
      if (!res.ok) {
        toast.error(res.error ?? "ย้อนกลับรายการไม่สำเร็จ");
      } else {
        toast.success(`ย้อนกลับยอด ${grpLabel} เรียบร้อยแล้ว`);
      }
    });
  }

  function handleToggleStatus() {
    const nextStatus = event.status === "open" ? "closed" : "open";
    startTransition(async () => {
      const res = await toggleEventStatusAction(event.id, nextStatus);
      if (!res.ok) {
        toast.error(res.error ?? "เปลี่ยนสถานะไม่สำเร็จ");
      } else {
        toast.success(nextStatus === "open" ? "เปิดรับยอดแล้ว" : "ปิดรับยอดแล้ว");
      }
    });
  }

  const announcementMsg = useMemo(
    () => formatAnnouncementMessage(event, baseUrl),
    [event, baseUrl]
  );

  const selectedGroupRow =
    activeSummaries.find((s) => s.event_group_id === selectedFollowUpGroupId) ??
    activeSummaries[0] ??
    null;

  const followUpMsg = useMemo(() => {
    if (!selectedGroupRow) return "";
    return formatFollowUpMessage(
      event,
      {
        code: selectedGroupRow.code,
        label: selectedGroupRow.label,
        rep_name: selectedGroupRow.rep_name,
      },
      baseUrl
    );
  }, [event, selectedGroupRow, baseUrl]);

  const summaryMsg = useMemo(
    () => formatSummaryMessage(event, activeSummaries, baseUrl, new Date()),
    [event, activeSummaries, baseUrl]
  );

  const feedbackCounts = useMemo(() => {
    const counts = { easy: 0, ok: 0, hard: 0 };
    for (const f of feedbacks) {
      counts[f.rating] += 1;
    }
    return counts;
  }, [feedbacks]);

  const isOpen = event.status === "open";

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            href="/admin/events"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
            กลับหน้ารายการงาน
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold text-slate-900">{event.title}</h1>
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                isOpen ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
              }`}
            >
              {isOpen ? "● เปิดรับยอด" : "● ปิดรับยอดแล้ว"}
            </span>
            <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
              หน่วย: {unit}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            📅 {formatEventDate(event.event_date)} · 📍 {event.venue} · 🍽️ {event.seats_per_table} คน/โต๊ะ
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/e/${event.slug}`}
            target="_blank"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <ExternalLink className="h-4 w-4" />
            หน้าฟอร์มสมาชิก
          </Link>

          <a
            href={`/api/admin/events/${event.id}/export`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </a>

          <button
            type="button"
            disabled={isPending}
            onClick={handleToggleStatus}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-sm font-semibold transition ${
              isOpen
                ? "border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100"
                : "border-emerald-200 bg-emerald-50 text-emerald-900 hover:bg-emerald-100"
            }`}
          >
            <Power className="h-4 w-4" />
            {isOpen ? "ปิดรับยอด (Cutoff)" : "เปิดรับยอดอีกครั้ง"}
          </button>
        </div>
      </div>

      {/* Overview Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-500">ผู้เข้าร่วมทั้งหมด</p>
          <p className="mt-2 text-3xl font-bold text-slate-900">
            {overview.totalHeadcount.toLocaleString("th-TH")}{" "}
            <span className="text-base font-normal text-slate-500">คน</span>
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-500">
            ประมาณการโต๊ะ ({event.seats_per_table} คน/โต๊ะ)
          </p>
          <p className="mt-2 text-3xl font-bold text-emerald-700">
            {overview.combinedTablesCeil === overview.perGroupTablesCeil
              ? `${overview.combinedTablesCeil}`
              : `${overview.combinedTablesCeil}–${overview.perGroupTablesCeil}`}{" "}
            <span className="text-base font-normal text-slate-500">โต๊ะ</span>
          </p>
          <p className="mt-1 text-xs text-slate-500">
            โต๊ะเต็มตาม{unit} {overview.dedicatedFullTables} โต๊ะ + เศษรวม{" "}
            {overview.totalRemainderSeats} คน
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-500">{unit}ที่แจ้งยอดแล้ว</p>
          <p className="mt-2 text-3xl font-bold text-slate-900">
            {overview.respondedGroups}{" "}
            <span className="text-base font-normal text-slate-500">
              / {overview.totalGroups} {unit}
            </span>
          </p>
          <p className="mt-1 text-xs text-slate-500">
            ยังเงียบ {overview.totalGroups - overview.respondedGroups} {unit}
            {hiddenCount > 0 ? ` · ซ่อนไว้ ${hiddenCount}` : ""}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {(
          [
            { key: "groups", label: `ตาราง${unit} & Quick-Edit`, icon: Table2 },
            { key: "line", label: "สร้างข้อความ LINE (3 แบบ)", icon: MessageSquareText },
            { key: "audit", label: `ประวัติ & Undo (${auditLogs.length})`, icon: History },
            { key: "feedback", label: `Feedback (${feedbacks.length})`, icon: Smile },
          ] as const
        ).map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => setActiveTab(key)}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
              activeTab === key
                ? "bg-slate-900 text-white"
                : "bg-white text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: Groups Tracker */}
      {activeTab === "groups" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative w-60">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={`ค้นหาชื่อ${unit}, ตัวแทน, หมายเหตุ...`}
                  className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-emerald-600"
                />
              </div>

              <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1">
                {(
                  [
                    { k: "all", label: `ทั้งหมด (${activeSummaries.length})` },
                    {
                      k: "silent",
                      label: `ยังเงียบ (${overview.totalGroups - overview.respondedGroups})`,
                    },
                    { k: "active", label: `แจ้งแล้ว (${overview.respondedGroups})` },
                    { k: "hidden", label: `ที่ซ่อน (${hiddenCount})` },
                  ] as const
                ).map(({ k, label }) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setFilter(k)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                      filter === k
                        ? "bg-emerald-600 text-white"
                        : "text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Add group specifically for this event */}
            <form onSubmit={handleAddEventGroup} className="flex items-center gap-2">
              <input
                value={newGroupLabel}
                onChange={(e) => setNewGroupLabel(e.target.value)}
                placeholder={`+ เพิ่ม${unit}เฉพาะงานนี้...`}
                disabled={isPending}
                className="w-48 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600"
              />
              <button
                type="submit"
                disabled={isPending || !newGroupLabel.trim()}
                className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                เพิ่ม
              </button>
            </form>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
            {filteredSummaries.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                ไม่พบรายการ{unit}ที่ตรงเงื่อนไข
              </div>
            ) : (
              <table className="w-full min-w-[860px] text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">{unit}</th>
                    <th className="px-4 py-3">ยอดคน (Quick-Edit + Enter)</th>
                    <th className="px-4 py-3">คำนวณโต๊ะ</th>
                    <th className="px-4 py-3">หมายเหตุล่าสุด</th>
                    <th className="px-4 py-3">ตัวแทน{unit}</th>
                    <th className="px-4 py-3 text-right">ตามงาน / จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredSummaries.map((row) => {
                    const calc = calculateTables(row.current_headcount, event.seats_per_table);
                    const draftVal =
                      quickValues[row.event_group_id] ?? String(row.current_headcount);
                    const isDirty =
                      quickValues[row.event_group_id] !== undefined &&
                      Number(quickValues[row.event_group_id]) !== row.current_headcount;
                    const isEditing = editingGroupId === row.event_group_id;
                    const followCopyKey = `followup-${row.event_group_id}`;

                    return (
                      <tr
                        key={row.event_group_id}
                        className={
                          !row.is_active
                            ? "bg-slate-50/80 opacity-75"
                            : row.current_headcount > 0
                              ? "bg-emerald-50/20"
                              : ""
                        }
                      >
                        <td className="px-4 py-3">
                          {isEditing ? (
                            <input
                              value={groupLabelDraft}
                              onChange={(e) => setGroupLabelDraft(e.target.value)}
                              className="w-36 rounded border border-slate-300 px-2 py-1 text-xs font-semibold"
                            />
                          ) : (
                            <div>
                              <p className="font-bold text-slate-900">{row.label}</p>
                              <p className="font-mono text-[11px] text-slate-400">
                                ?group={row.code}
                              </p>
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              min={0}
                              max={5000}
                              value={draftVal}
                              onChange={(e) =>
                                setQuickValues((prev) => ({
                                  ...prev,
                                  [row.event_group_id]: e.target.value,
                                }))
                              }
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  handleQuickSave(row);
                                }
                              }}
                              aria-label={`แก้ไขยอด ${row.label}`}
                              className="w-24 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-center font-semibold text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                            />
                            {isDirty && (
                              <button
                                type="button"
                                disabled={isPending}
                                onClick={() => handleQuickSave(row)}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                              >
                                <Save className="h-3.5 w-3.5" />
                                บันทึก
                              </button>
                            )}
                          </div>
                        </td>

                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded-lg px-2.5 py-1 text-xs font-semibold ${
                              row.current_headcount > 0
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-slate-100 text-slate-500"
                            }`}
                          >
                            {calc.displayText}
                          </span>
                        </td>

                        <td className="max-w-[200px] px-4 py-3 text-xs text-slate-600">
                          {row.latest_note ? (
                            <p className="truncate" title={row.latest_note}>
                              {row.latest_note}
                            </p>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                          {row.latest_reporter_name && (
                            <p className="mt-0.5 text-[11px] text-slate-400">
                              โดย {row.latest_reporter_name}
                            </p>
                          )}
                        </td>

                        <td className="px-4 py-3 text-xs">
                          {isEditing ? (
                            <div className="flex flex-col gap-1.5">
                              <input
                                value={repNameDraft}
                                onChange={(e) => setRepNameDraft(e.target.value)}
                                placeholder={`ชื่อตัวแทน${unit}`}
                                className="rounded border border-slate-300 px-2 py-1 text-xs"
                              />
                              <input
                                value={repContactDraft}
                                onChange={(e) => setRepContactDraft(e.target.value)}
                                placeholder="เบอร์ / LINE"
                                className="rounded border border-slate-300 px-2 py-1 text-xs"
                              />
                              <div className="flex gap-1">
                                <button
                                  type="button"
                                  disabled={isPending}
                                  onClick={() => handleSaveGroupInfo(row.event_group_id)}
                                  className="rounded bg-emerald-600 px-2 py-1 text-[11px] font-semibold text-white"
                                >
                                  บันทึก
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingGroupId(null)}
                                  className="rounded bg-slate-200 px-2 py-1 text-[11px] text-slate-700"
                                >
                                  ยกเลิก
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <p className="font-medium text-slate-800">
                                  {row.rep_name ?? "-"}
                                </p>
                                {row.rep_contact && (
                                  <p className="text-slate-500">{row.rep_contact}</p>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingGroupId(row.event_group_id);
                                  setGroupLabelDraft(row.label);
                                  setRepNameDraft(row.rep_name ?? "");
                                  setRepContactDraft(row.rep_contact ?? "");
                                }}
                                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                                title={`แก้ไขชื่อ${unit}และตัวแทน`}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {row.is_active && (
                              <button
                                type="button"
                                onClick={() =>
                                  copyText(
                                    followCopyKey,
                                    formatFollowUpMessage(
                                      event,
                                      {
                                        code: row.code,
                                        label: row.label,
                                        rep_name: row.rep_name,
                                      },
                                      baseUrl
                                    )
                                  )
                                }
                                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-emerald-500 hover:text-emerald-700"
                              >
                                {copiedKey === followCopyKey ? (
                                  <>
                                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                                    คัดลอกแล้ว
                                  </>
                                ) : (
                                  <>
                                    <Copy className="h-3.5 w-3.5" />
                                    Copy ทักตาม
                                  </>
                                )}
                              </button>
                            )}

                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() => handleToggleGroupActive(row)}
                              title={row.is_active ? `ซ่อน${unit}นี้` : `แสดง${unit}นี้กลับ`}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
                            >
                              {row.is_active ? (
                                <EyeOff className="h-3.5 w-3.5" />
                              ) : (
                                <>
                                  <Eye className="h-3.5 w-3.5" />
                                  แสดงกลับ
                                </>
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: LINE Message Generator (3 Templates) */}
      {activeTab === "line" && (
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Template 1 */}
          <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="font-bold text-slate-900">1. เปิดรับยอด (ประกาศกลุ่ม)</h2>
                <p className="text-xs text-slate-500">ส่งเข้ากลุ่มรวมทุก{unit}</p>
              </div>
              <button
                type="button"
                onClick={() => copyText("tpl1", announcementMsg)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                {copiedKey === "tpl1" ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copiedKey === "tpl1" ? "คัดลอกแล้ว" : "Copy"}
              </button>
            </div>
            <textarea
              readOnly
              value={announcementMsg}
              rows={14}
              className="w-full flex-1 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-800"
            />
          </div>

          {/* Template 2 */}
          <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <h2 className="font-bold text-slate-900">2. ทักตามตัวแทน{unit}</h2>
                <p className="text-xs text-slate-500">ฝังลิงก์ล็อก{unit} `?group=...`</p>
              </div>
              <button
                type="button"
                disabled={!followUpMsg}
                onClick={() => copyText("tpl2", followUpMsg)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {copiedKey === "tpl2" ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copiedKey === "tpl2" ? "คัดลอกแล้ว" : "Copy"}
              </button>
            </div>
            <div className="mb-3">
              <label className="mb-1 block text-xs font-medium text-slate-600">
                เลือก{unit}ที่จะทักตาม:
              </label>
              <select
                value={selectedGroupRow?.event_group_id ?? ""}
                onChange={(e) => setSelectedFollowUpGroupId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {activeSummaries.map((s) => (
                  <option key={s.event_group_id} value={s.event_group_id}>
                    {s.label} ({s.current_headcount} คน)
                    {s.rep_name ? ` — ${s.rep_name}` : ""}
                  </option>
                ))}
              </select>
            </div>
            <textarea
              readOnly
              value={followUpMsg}
              rows={11}
              className="w-full flex-1 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-800"
            />
          </div>

          {/* Template 3 */}
          <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="font-bold text-slate-900">3. สรุปยอด Real-time</h2>
                <p className="text-xs text-slate-500">แสดงเฉพาะ{unit}ที่มียอด &gt; 0</p>
              </div>
              <button
                type="button"
                onClick={() => copyText("tpl3", summaryMsg)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                {copiedKey === "tpl3" ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copiedKey === "tpl3" ? "คัดลอกแล้ว" : "Copy"}
              </button>
            </div>
            <textarea
              readOnly
              value={summaryMsg}
              rows={14}
              className="w-full flex-1 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-800"
            />
          </div>
        </div>
      )}

      {/* TAB 3: Audit Log & Undo */}
      {activeTab === "audit" && (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          {auditLogs.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              ยังไม่มีประวัติการแจ้งยอดในงานนี้
            </div>
          ) : (
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">เวลา</th>
                  <th className="px-4 py-3">{unit}</th>
                  <th className="px-4 py-3">การเปลี่ยนแปลง</th>
                  <th className="px-4 py-3">ผู้แจ้ง / ช่องทาง</th>
                  <th className="px-4 py-3">หมายเหตุ</th>
                  <th className="px-4 py-3 text-right">ย้อนกลับ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {auditLogs.map((log) => {
                  const prevTotal = Math.max(0, log.resulting_total - log.delta);
                  const isLatestForGroup =
                    latestReportIdByGroup.get(log.event_group_id) === log.id;
                  const grpLabel =
                    groupMap.get(log.event_group_id)?.label ??
                    (log.generation_id ? `รุ่น ${log.generation_id}` : "-");

                  return (
                    <tr key={log.id}>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">
                        {formatThaiDateTime(log.created_at)}
                      </td>
                      <td className="px-4 py-3 font-bold text-slate-900">
                        {grpLabel}
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-slate-500">{prevTotal}</span>
                        <span className="mx-1.5 text-slate-400">→</span>
                        <span className="font-bold text-slate-900">
                          {log.resulting_total} คน
                        </span>
                        <span
                          className={`ml-2 rounded px-1.5 py-0.5 text-xs font-semibold ${
                            log.delta > 0
                              ? "bg-emerald-50 text-emerald-700"
                              : log.delta < 0
                                ? "bg-amber-50 text-amber-800"
                                : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {log.delta > 0 ? `+${log.delta}` : log.delta}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <span
                          className={`mr-1.5 inline-flex rounded-full px-2 py-0.5 font-semibold ${
                            log.source === "staff"
                              ? "bg-indigo-50 text-indigo-700"
                              : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {log.source === "staff" ? "เจ้าหน้าที่" : "สมาชิก"}
                        </span>
                        <span className="font-medium text-slate-800">
                          {log.reporter_name ?? "-"}
                        </span>
                        {log.reporter_phone && (
                          <span className="ml-1 text-slate-500">
                            ({log.reporter_phone})
                          </span>
                        )}
                      </td>
                      <td className="max-w-[200px] truncate px-4 py-3 text-xs text-slate-600">
                        {log.note ?? "-"}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {isLatestForGroup ? (
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleRevert(log)}
                            className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-50"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            Revert
                          </button>
                        ) : (
                          <span className="text-xs text-slate-300">-</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* TAB 4: Feedback */}
      {activeTab === "feedback" && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium text-slate-500">😊 ง่ายมาก</p>
              <p className="mt-1 text-2xl font-bold text-emerald-700">
                {feedbackCounts.easy}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium text-slate-500">🙂 พอใช้ได้</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {feedbackCounts.ok}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium text-slate-500">😕 งงตรงไหน</p>
              <p className="mt-1 text-2xl font-bold text-amber-700">
                {feedbackCounts.hard}
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
            {feedbacks.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                ยังไม่มีข้อเสนอแนะสำหรับงานนี้
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {feedbacks.map((f) => (
                  <li key={f.id} className="flex items-start justify-between gap-4 px-5 py-3.5">
                    <div>
                      <span className="text-sm font-semibold text-slate-900">
                        {f.rating === "easy"
                          ? "😊 ง่ายมาก"
                          : f.rating === "ok"
                            ? "🙂 พอใช้ได้"
                            : "😕 งงตรงไหน"}
                      </span>
                      {f.comment && (
                        <p className="mt-1 text-sm text-slate-600">{f.comment}</p>
                      )}
                    </div>
                    <span className="whitespace-nowrap text-xs text-slate-400">
                      {formatThaiDateTime(f.created_at)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
