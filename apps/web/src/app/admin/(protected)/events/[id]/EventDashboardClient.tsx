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
  Users,
  Smile,
  Pencil,
  Save,
  Plus,
  EyeOff,
  Eye,
  Calculator,
} from "lucide-react";
import {
  calculateEventTableSummary,
  calculateTables,
  formatAnnouncementMessage,
  formatEventDate,
  formatFollowUpMessage,
  formatSummaryMessage,
} from "@check-yod/core";
import type {
  EventGroupSummaryRow,
  EventRow,
  FeedbackRow,
  HeadcountReportRow,
} from "@check-yod/db";
import {
  createEventGroupAction,
  revertReportAction,
  staffQuickEditHeadcountAction,
  toggleEventStatusAction,
  updateEventGroupAction,
} from "../../actions";

type TabKey = "groups" | "line" | "tables" | "audit" | "feedback";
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

  // Optional Table Calculator state (post-headcount feature)
  const [calcSeatsPerTable, setCalcSeatsPerTable] = useState<number>(
    event.seats_per_table || 10
  );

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
        calcSeatsPerTable
      ),
    [activeSummaries, calcSeatsPerTable]
  );

  const responsePct =
    overview.totalGroups > 0
      ? Math.round((overview.respondedGroups / overview.totalGroups) * 100)
      : 0;
  const silentCount = overview.totalGroups - overview.respondedGroups;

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

  const activeRespondedGroups = useMemo(
    () => activeSummaries.filter((s) => s.current_headcount > 0),
    [activeSummaries]
  );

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

  const tablePlanCopyText = useMemo(() => {
    const lines = [
      `🪑 ประมาณการจัดโต๊ะ: ${event.title}`,
      `👥 ผู้เข้าร่วมรวม: ${overview.totalHeadcount.toLocaleString("th-TH")} คน (คำนวณที่ ${calcSeatsPerTable} คน/โต๊ะ)`,
      `📊 สรุปโต๊ะ: ${
        overview.combinedTablesCeil === overview.perGroupTablesCeil
          ? `${overview.combinedTablesCeil} โต๊ะ`
          : `${overview.combinedTablesCeil}–${overview.perGroupTablesCeil} โต๊ะ`
      } (โต๊ะเต็มตาม${unit} ${overview.dedicatedFullTables} โต๊ะ + เศษรวม ${overview.totalRemainderSeats} คน)`,
      ``,
      ...activeRespondedGroups.map((g) => {
        const c = calculateTables(g.current_headcount, calcSeatsPerTable);
        return `• ${g.label}: ${g.current_headcount} คน → ${c.displayText}`;
      }),
    ];
    return lines.join("\n");
  }, [event.title, overview, calcSeatsPerTable, unit, activeRespondedGroups]);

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
            className="inline-flex items-center gap-1.5 text-sm font-medium text-stone-500 hover:text-[#800020]"
          >
            <ArrowLeft className="h-4 w-4" />
            กลับหน้ารายการงาน
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold text-stone-900">{event.title}</h1>
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                isOpen ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-900"
              }`}
            >
              {isOpen ? "● เปิดรับยอด" : "● ปิดรับยอดแล้ว"}
            </span>
            <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
              หน่วย: {unit}
            </span>
          </div>
          <p className="mt-1 text-sm text-stone-600">
            📅 {formatEventDate(event.event_date)} · 📍 {event.venue}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/e/${event.slug}`}
            target="_blank"
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-sm font-medium text-stone-700 hover:border-rose-200 hover:bg-rose-50 hover:text-[#800020]"
          >
            <ExternalLink className="h-4 w-4" />
            หน้าฟอร์มสมาชิก
          </Link>

          <a
            href={`/api/admin/events/${event.id}/export`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-sm font-medium text-stone-700 hover:border-rose-200 hover:bg-rose-50 hover:text-[#800020]"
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

      {/* Headcount-Focused Overview Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-rose-200/80 bg-white p-5 shadow-xs">
          <p className="text-sm font-medium text-stone-500">ผู้เข้าร่วมทั้งหมด</p>
          <p className="mt-2 text-3xl font-extrabold text-[#800020]">
            {overview.totalHeadcount.toLocaleString("th-TH")}{" "}
            <span className="text-base font-normal text-stone-500">คน</span>
          </p>
          <p className="mt-1.5 text-xs text-stone-500">
            รวมจากทุก{unit}ที่เปิดใช้งานในงานนี้
          </p>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-stone-500">{unit}ที่แจ้งยอดแล้ว</p>
            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-800">
              {responsePct}%
            </span>
          </div>
          <p className="mt-2 text-3xl font-bold text-stone-900">
            {overview.respondedGroups}{" "}
            <span className="text-base font-normal text-stone-500">
              / {overview.totalGroups} {unit}
            </span>
          </p>
          <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-stone-100">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#800020] to-amber-500 transition-all"
              style={{ width: `${responsePct}%` }}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
          <p className="text-sm font-medium text-stone-500">ยังไม่ได้แจ้งยอด</p>
          <p className="mt-2 text-3xl font-bold text-amber-700">
            {silentCount}{" "}
            <span className="text-base font-normal text-stone-500">{unit}</span>
          </p>
          <div className="mt-1.5 flex items-center justify-between text-xs">
            <span className="text-stone-500">
              {hiddenCount > 0 ? `ซ่อนไว้ ${hiddenCount} ${unit}` : "พร้อมทักตามตัวแทน"}
            </span>
            {silentCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  setActiveTab("groups");
                  setFilter("silent");
                }}
                className="font-semibold text-[#800020] hover:underline"
              >
                ดูรายการที่ยังเงียบ →
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-stone-200 pb-3">
        {(
          [
            { key: "groups", label: `เช็กยอดตาม${unit}`, icon: Users },
            { key: "line", label: "ข้อความ LINE (3 แบบ)", icon: MessageSquareText },
            { key: "tables", label: "คำนวณจัดโต๊ะ (เสริม)", icon: Calculator },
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
                ? "bg-[#800020] text-white shadow-xs"
                : "border border-stone-200 bg-white text-stone-600 hover:border-rose-200 hover:text-[#800020]"
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: Groups Headcount Tracker */}
      {activeTab === "groups" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative w-60">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={`ค้นหาชื่อ${unit}, ตัวแทน, หมายเหตุ...`}
                  className="w-full rounded-xl border border-stone-300 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-[#800020]"
                />
              </div>

              <div className="flex items-center gap-1 rounded-xl border border-stone-200 bg-white p-1">
                {(
                  [
                    { k: "all", label: `ทั้งหมด (${activeSummaries.length})` },
                    { k: "silent", label: `ยังเงียบ (${silentCount})` },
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
                        ? "bg-[#800020] text-white"
                        : "text-stone-600 hover:bg-rose-50 hover:text-[#800020]"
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
                className="w-48 rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#800020]"
              />
              <button
                type="submit"
                disabled={isPending || !newGroupLabel.trim()}
                className="inline-flex items-center gap-1 rounded-xl bg-[#800020] px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-[#660019] disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                เพิ่ม
              </button>
            </form>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white shadow-xs">
            {filteredSummaries.length === 0 ? (
              <div className="p-10 text-center text-sm text-stone-500">
                ไม่พบรายการ{unit}ที่ตรงเงื่อนไข
              </div>
            ) : (
              <table className="w-full min-w-[820px] text-left text-sm">
                <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase text-stone-500">
                  <tr>
                    <th className="px-4 py-3">{unit}</th>
                    <th className="px-4 py-3">จำนวนผู้เข้าร่วม (Quick-Edit + Enter)</th>
                    <th className="px-4 py-3">สถานะ</th>
                    <th className="px-4 py-3">หมายเหตุล่าสุด</th>
                    <th className="px-4 py-3">ตัวแทน{unit}</th>
                    <th className="px-4 py-3 text-right">ตามงาน / จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {filteredSummaries.map((row) => {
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
                            ? "bg-stone-50/80 opacity-75"
                            : row.current_headcount > 0
                              ? "bg-rose-50/25"
                              : ""
                        }
                      >
                        <td className="px-4 py-3">
                          {isEditing ? (
                            <input
                              value={groupLabelDraft}
                              onChange={(e) => setGroupLabelDraft(e.target.value)}
                              className="w-36 rounded border border-stone-300 px-2 py-1 text-xs font-semibold"
                            />
                          ) : (
                            <div>
                              <p className="font-bold text-stone-900">{row.label}</p>
                              <p className="font-mono text-[11px] text-stone-400">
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
                              className="w-24 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-center font-bold text-stone-900 outline-none focus:border-[#800020] focus:ring-2 focus:ring-rose-100"
                            />
                            <span className="text-xs text-stone-500">คน</span>
                            {isDirty && (
                              <button
                                type="button"
                                disabled={isPending}
                                onClick={() => handleQuickSave(row)}
                                className="inline-flex items-center gap-1 rounded-lg bg-[#800020] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#660019]"
                              >
                                <Save className="h-3.5 w-3.5" />
                                บันทึก
                              </button>
                            )}
                          </div>
                        </td>

                        <td className="px-4 py-3">
                          {row.current_headcount > 0 ? (
                            <span className="inline-flex rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-[#800020]">
                              แจ้งยอดแล้ว
                            </span>
                          ) : (
                            <span className="inline-flex rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-medium text-stone-500">
                              ยังไม่แจ้ง
                            </span>
                          )}
                        </td>

                        <td className="max-w-[200px] px-4 py-3 text-xs text-stone-600">
                          {row.latest_note ? (
                            <p className="truncate" title={row.latest_note}>
                              {row.latest_note}
                            </p>
                          ) : (
                            <span className="text-stone-400">-</span>
                          )}
                          {row.latest_reporter_name && (
                            <p className="mt-0.5 text-[11px] text-stone-400">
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
                                className="rounded border border-stone-300 px-2 py-1 text-xs"
                              />
                              <input
                                value={repContactDraft}
                                onChange={(e) => setRepContactDraft(e.target.value)}
                                placeholder="เบอร์ / LINE"
                                className="rounded border border-stone-300 px-2 py-1 text-xs"
                              />
                              <div className="flex gap-1">
                                <button
                                  type="button"
                                  disabled={isPending}
                                  onClick={() => handleSaveGroupInfo(row.event_group_id)}
                                  className="rounded bg-[#800020] px-2 py-1 text-[11px] font-semibold text-white"
                                >
                                  บันทึก
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingGroupId(null)}
                                  className="rounded bg-stone-200 px-2 py-1 text-[11px] text-stone-700"
                                >
                                  ยกเลิก
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <p className="font-medium text-stone-800">
                                  {row.rep_name ?? "-"}
                                </p>
                                {row.rep_contact && (
                                  <p className="text-stone-500">{row.rep_contact}</p>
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
                                className="rounded p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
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
                                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-700 transition hover:border-[#800020] hover:text-[#800020]"
                              >
                                {copiedKey === followCopyKey ? (
                                  <>
                                    <Check className="h-3.5 w-3.5 text-[#800020]" />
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
                              className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2 py-1.5 text-xs text-stone-500 transition hover:bg-stone-100 hover:text-stone-800"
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
          <div className="flex flex-col rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="font-bold text-stone-900">1. เปิดรับยอด (ประกาศกลุ่ม)</h2>
                <p className="text-xs text-stone-500">ส่งเข้ากลุ่มรวมทุก{unit}</p>
              </div>
              <button
                type="button"
                onClick={() => copyText("tpl1", announcementMsg)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#800020] px-3 py-2 text-xs font-semibold text-white hover:bg-[#660019]"
              >
                {copiedKey === "tpl1" ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copiedKey === "tpl1" ? "คัดลอกแล้ว" : "Copy"}
              </button>
            </div>
            <textarea
              readOnly
              value={announcementMsg}
              rows={14}
              className="w-full flex-1 rounded-xl border border-stone-200 bg-stone-50 p-3 text-xs leading-relaxed text-stone-800"
            />
          </div>

          {/* Template 2 */}
          <div className="flex flex-col rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <h2 className="font-bold text-stone-900">2. ทักตามตัวแทน{unit}</h2>
                <p className="text-xs text-stone-500">ฝังลิงก์ล็อก{unit} `?group=...`</p>
              </div>
              <button
                type="button"
                disabled={!followUpMsg}
                onClick={() => copyText("tpl2", followUpMsg)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#800020] px-3 py-2 text-xs font-semibold text-white hover:bg-[#660019] disabled:opacity-50"
              >
                {copiedKey === "tpl2" ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copiedKey === "tpl2" ? "คัดลอกแล้ว" : "Copy"}
              </button>
            </div>
            <div className="mb-3">
              <label className="mb-1 block text-xs font-medium text-stone-600">
                เลือก{unit}ที่จะทักตาม:
              </label>
              <select
                value={selectedGroupRow?.event_group_id ?? ""}
                onChange={(e) => setSelectedFollowUpGroupId(e.target.value)}
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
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
              className="w-full flex-1 rounded-xl border border-stone-200 bg-stone-50 p-3 text-xs leading-relaxed text-stone-800"
            />
          </div>

          {/* Template 3 */}
          <div className="flex flex-col rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="font-bold text-stone-900">3. สรุปยอด Real-time</h2>
                <p className="text-xs text-stone-500">แสดงเฉพาะ{unit}ที่มียอด &gt; 0</p>
              </div>
              <button
                type="button"
                onClick={() => copyText("tpl3", summaryMsg)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#800020] px-3 py-2 text-xs font-semibold text-white hover:bg-[#660019]"
              >
                {copiedKey === "tpl3" ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copiedKey === "tpl3" ? "คัดลอกแล้ว" : "Copy"}
              </button>
            </div>
            <textarea
              readOnly
              value={summaryMsg}
              rows={14}
              className="w-full flex-1 rounded-xl border border-stone-200 bg-stone-50 p-3 text-xs leading-relaxed text-stone-800"
            />
          </div>
        </div>
      )}

      {/* TAB 3: Optional Post-Headcount Table Calculator */}
      {activeTab === "tables" && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="flex items-center gap-2 text-base font-bold text-stone-900">
                  <Calculator className="h-5 w-5 text-[#800020]" />
                  เครื่องมือคำนวณจัดโต๊ะจากยอดคนปัจจุบัน (ฟีเจอร์เสริม)
                </h2>
                <p className="mt-1 text-xs text-stone-600">
                  ปรับลองจำนวนที่นั่งต่อโต๊ะได้อิสระหลังจากทราบยอดผู้เข้าร่วมแล้ว โดยไม่กระทบข้อมูลยอดคนของงาน
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-stone-700">จำนวนคนต่อโต๊ะ:</span>
                {[8, 10, 12].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setCalcSeatsPerTable(preset)}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                      calcSeatsPerTable === preset
                        ? "border-[#800020] bg-[#800020] text-white"
                        : "border-stone-300 bg-white text-stone-700 hover:border-[#800020]"
                    }`}
                  >
                    {preset} คน
                  </button>
                ))}
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={calcSeatsPerTable}
                  onChange={(e) => {
                    const n = Number(e.target.value);
                    if (Number.isFinite(n) && n >= 1 && n <= 50) {
                      setCalcSeatsPerTable(Math.floor(n));
                    }
                  }}
                  aria-label="กำหนดจำนวนคนต่อโต๊ะเอง"
                  className="w-16 rounded-xl border border-stone-300 bg-white px-2.5 py-1.5 text-center text-sm font-bold text-stone-900 outline-none focus:border-[#800020]"
                />
              </div>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-stone-200 bg-white p-4">
                <p className="text-xs text-stone-500">ประมาณการโต๊ะรวม ({calcSeatsPerTable} คน/โต๊ะ)</p>
                <p className="mt-1 text-2xl font-extrabold text-[#800020]">
                  {overview.combinedTablesCeil === overview.perGroupTablesCeil
                    ? `${overview.combinedTablesCeil}`
                    : `${overview.combinedTablesCeil}–${overview.perGroupTablesCeil}`}{" "}
                  <span className="text-sm font-normal text-stone-500">โต๊ะ</span>
                </p>
              </div>
              <div className="rounded-xl border border-stone-200 bg-white p-4">
                <p className="text-xs text-stone-500">โต๊ะเต็มแยกตาม{unit}</p>
                <p className="mt-1 text-2xl font-bold text-stone-900">
                  {overview.dedicatedFullTables}{" "}
                  <span className="text-sm font-normal text-stone-500">โต๊ะ</span>
                </p>
              </div>
              <div className="rounded-xl border border-stone-200 bg-white p-4">
                <p className="text-xs text-stone-500">เศษที่นั่งรวม (สำหรับจัดนั่งรวม)</p>
                <p className="mt-1 text-2xl font-bold text-amber-700">
                  {overview.totalRemainderSeats}{" "}
                  <span className="text-sm font-normal text-stone-500">คน</span>
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-white shadow-xs">
            <div className="flex items-center justify-between border-b border-stone-100 px-5 py-3.5">
              <h3 className="text-sm font-bold text-stone-900">
                รายละเอียดการจัดโต๊ะเฉพาะ{unit}ที่มียอด ({activeRespondedGroups.length} {unit})
              </h3>
              <button
                type="button"
                disabled={activeRespondedGroups.length === 0}
                onClick={() => copyText("table-plan", tablePlanCopyText)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#800020] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#660019] disabled:opacity-50"
              >
                {copiedKey === "table-plan" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedKey === "table-plan" ? "คัดลอกแล้ว" : "Copy สรุปโต๊ะ"}
              </button>
            </div>

            {activeRespondedGroups.length === 0 ? (
              <div className="p-10 text-center text-sm text-stone-500">
                ยังไม่มี{unit}ที่แจ้งยอดเข้ามา จึงยังไม่มีข้อมูลสำหรับคำนวณโต๊ะ
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-stone-200 bg-stone-50 text-xs text-stone-500">
                    <tr>
                      <th className="px-4 py-3">{unit}</th>
                      <th className="px-4 py-3">จำนวนคน</th>
                      <th className="px-4 py-3">โต๊ะเต็ม ({calcSeatsPerTable} คน)</th>
                      <th className="px-4 py-3">เศษที่นั่ง</th>
                      <th className="px-4 py-3">สรุป</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {activeRespondedGroups.map((row) => {
                      const calc = calculateTables(row.current_headcount, calcSeatsPerTable);
                      return (
                        <tr key={row.event_group_id}>
                          <td className="px-4 py-3 font-bold text-stone-900">{row.label}</td>
                          <td className="px-4 py-3 font-semibold text-stone-800">
                            {row.current_headcount.toLocaleString("th-TH")} คน
                          </td>
                          <td className="px-4 py-3 text-stone-700">{calc.fullTables} โต๊ะ</td>
                          <td className="px-4 py-3 text-amber-700">
                            {calc.remainder > 0 ? `${calc.remainder} คน` : "-"}
                          </td>
                          <td className="px-4 py-3">
                            <span className="inline-flex rounded-lg bg-rose-50 px-2.5 py-1 text-xs font-semibold text-[#800020]">
                              {calc.displayText}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: Audit Log & Undo */}
      {activeTab === "audit" && (
        <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white shadow-xs">
          {auditLogs.length === 0 ? (
            <div className="p-10 text-center text-sm text-stone-500">
              ยังไม่มีประวัติการแจ้งยอดในงานนี้
            </div>
          ) : (
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase text-stone-500">
                <tr>
                  <th className="px-4 py-3">เวลา</th>
                  <th className="px-4 py-3">{unit}</th>
                  <th className="px-4 py-3">การเปลี่ยนแปลง</th>
                  <th className="px-4 py-3">ผู้แจ้ง / ช่องทาง</th>
                  <th className="px-4 py-3">หมายเหตุ</th>
                  <th className="px-4 py-3 text-right">ย้อนกลับ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {auditLogs.map((log) => {
                  const prevTotal = Math.max(0, log.resulting_total - log.delta);
                  const isLatestForGroup =
                    latestReportIdByGroup.get(log.event_group_id) === log.id;
                  const grpLabel =
                    groupMap.get(log.event_group_id)?.label ??
                    (log.generation_id ? `รุ่น ${log.generation_id}` : "-");

                  return (
                    <tr key={log.id}>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-stone-500">
                        {formatThaiDateTime(log.created_at)}
                      </td>
                      <td className="px-4 py-3 font-bold text-stone-900">
                        {grpLabel}
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-stone-500">{prevTotal}</span>
                        <span className="mx-1.5 text-stone-400">→</span>
                        <span className="font-bold text-stone-900">
                          {log.resulting_total} คน
                        </span>
                        <span
                          className={`ml-2 rounded px-1.5 py-0.5 text-xs font-semibold ${
                            log.delta > 0
                              ? "bg-rose-50 text-[#800020]"
                              : log.delta < 0
                                ? "bg-amber-50 text-amber-800"
                                : "bg-stone-100 text-stone-600"
                          }`}
                        >
                          {log.delta > 0 ? `+${log.delta}` : log.delta}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <span
                          className={`mr-1.5 inline-flex rounded-full px-2 py-0.5 font-semibold ${
                            log.source === "staff"
                              ? "bg-amber-50 text-amber-900"
                              : "bg-stone-100 text-stone-700"
                          }`}
                        >
                          {log.source === "staff" ? "เจ้าหน้าที่" : "สมาชิก"}
                        </span>
                        <span className="font-medium text-stone-800">
                          {log.reporter_name ?? "-"}
                        </span>
                        {log.reporter_phone && (
                          <span className="ml-1 text-stone-500">
                            ({log.reporter_phone})
                          </span>
                        )}
                      </td>
                      <td className="max-w-[200px] truncate px-4 py-3 text-xs text-stone-600">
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
                          <span className="text-xs text-stone-300">-</span>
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

      {/* TAB 5: Feedback */}
      {activeTab === "feedback" && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-stone-200 bg-white p-4">
              <p className="text-xs font-medium text-stone-500">😊 ง่ายมาก</p>
              <p className="mt-1 text-2xl font-bold text-[#800020]">
                {feedbackCounts.easy}
              </p>
            </div>
            <div className="rounded-2xl border border-stone-200 bg-white p-4">
              <p className="text-xs font-medium text-stone-500">🙂 พอใช้ได้</p>
              <p className="mt-1 text-2xl font-bold text-stone-900">
                {feedbackCounts.ok}
              </p>
            </div>
            <div className="rounded-2xl border border-stone-200 bg-white p-4">
              <p className="text-xs font-medium text-stone-500">😕 งงตรงไหน</p>
              <p className="mt-1 text-2xl font-bold text-amber-700">
                {feedbackCounts.hard}
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-white shadow-xs">
            {feedbacks.length === 0 ? (
              <div className="p-10 text-center text-sm text-stone-500">
                ยังไม่มีข้อเสนอแนะสำหรับงานนี้
              </div>
            ) : (
              <ul className="divide-y divide-stone-100">
                {feedbacks.map((f) => (
                  <li key={f.id} className="flex items-start justify-between gap-4 px-5 py-3.5">
                    <div>
                      <span className="text-sm font-semibold text-stone-900">
                        {f.rating === "easy"
                          ? "😊 ง่ายมาก"
                          : f.rating === "ok"
                            ? "🙂 พอใช้ได้"
                            : "😕 งงตรงไหน"}
                      </span>
                      {f.comment && (
                        <p className="mt-1 text-sm text-stone-600">{f.comment}</p>
                      )}
                    </div>
                    <span className="whitespace-nowrap text-xs text-stone-400">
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
