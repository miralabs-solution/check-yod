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
  CalendarDays,
  MapPin,
  Loader2,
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
  const [pendingKey, setPendingKey] = useState<string | null>(null);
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

    setPendingKey(`quick-${row.event_group_id}`);
    startTransition(async () => {
      const res = await staffQuickEditHeadcountAction({
        eventId: event.id,
        eventGroupId: row.event_group_id,
        newTotal: parsed,
      });
      setPendingKey(null);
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

    setPendingKey("add-group");
    startTransition(async () => {
      const res = await createEventGroupAction({
        eventId: event.id,
        label,
      });
      setPendingKey(null);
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

    setPendingKey(`info-${groupId}`);
    startTransition(async () => {
      const res = await updateEventGroupAction({
        id: groupId,
        eventId: event.id,
        label: groupLabelDraft.trim(),
        repName: repNameDraft,
        repContact: repContactDraft,
      });
      setPendingKey(null);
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
    setPendingKey(`vis-${row.event_group_id}`);
    startTransition(async () => {
      const res = await updateEventGroupAction({
        id: row.event_group_id,
        eventId: event.id,
        isActive: nextActive,
      });
      setPendingKey(null);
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
    setPendingKey(`revert-${report.id}`);
    startTransition(async () => {
      const res = await revertReportAction(event.id, report.id);
      setPendingKey(null);
      if (!res.ok) {
        toast.error(res.error ?? "ย้อนกลับรายการไม่สำเร็จ");
      } else {
        toast.success(`ย้อนกลับยอด ${grpLabel} เรียบร้อยแล้ว`);
      }
    });
  }

  function handleToggleStatus() {
    const nextStatus = event.status === "open" ? "closed" : "open";
    setPendingKey("toggle-status");
    startTransition(async () => {
      const res = await toggleEventStatusAction(event.id, nextStatus);
      setPendingKey(null);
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
    <div className="animate-fade-up space-y-6">
      {/* Minimal Top Bar */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <Link
            href="/admin/events"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-400 transition-colors hover:text-neutral-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            รายการงาน
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-[-0.02em] text-neutral-950">
              {event.title}
            </h1>
            <span className="inline-flex items-center gap-1.5 rounded-md border border-neutral-200 bg-white px-2 py-0.5 text-xs font-medium text-neutral-700">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isOpen ? "bg-emerald-500" : "bg-amber-500"
                }`}
              />
              {isOpen ? "เปิดรับยอด" : "ปิดรับยอดแล้ว"}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-neutral-500">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="h-3.5 w-3.5 text-neutral-400" strokeWidth={1.75} />
              {formatEventDate(event.event_date)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-neutral-400" strokeWidth={1.75} />
              {event.venue}
            </span>
            <span className="text-neutral-400">หน่วย: {unit}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/e/${event.slug}`}
            target="_blank"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-50 hover:text-neutral-950"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            หน้าฟอร์ม
          </Link>

          <a
            href={`/api/admin/events/${event.id}/export`}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-50 hover:text-neutral-950"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </a>

          <button
            type="button"
            disabled={isPending}
            onClick={handleToggleStatus}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 text-xs font-medium text-neutral-700 transition-all hover:border-[#7a1228] hover:text-[#7a1228] active:scale-[0.98] disabled:opacity-50"
          >
            {pendingKey === "toggle-status" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Power className="h-3.5 w-3.5" />
            )}
            {isOpen ? "ปิดรับยอด" : "เปิดรับยอด"}
          </button>
        </div>
      </div>

      {/* Unified Minimal Metric Strip */}
      <div className="grid divide-y divide-neutral-200/80 overflow-hidden rounded-xl border border-neutral-200/80 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.02)] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="p-5">
          <p className="text-xs font-medium text-neutral-500">ผู้เข้าร่วมทั้งหมด</p>
          <p className="mt-1.5 text-3xl font-semibold tabular-nums tracking-tight text-[#7a1228]">
            {overview.totalHeadcount.toLocaleString("th-TH")}{" "}
            <span className="text-sm font-normal text-neutral-400">คน</span>
          </p>
        </div>

        <div className="p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-neutral-500">{unit}ที่แจ้งยอดแล้ว</p>
            <span className="text-xs font-medium tabular-nums text-neutral-400">
              {responsePct}%
            </span>
          </div>
          <p className="mt-1.5 text-3xl font-semibold tabular-nums tracking-tight text-neutral-950">
            {overview.respondedGroups}{" "}
            <span className="text-sm font-normal text-neutral-400">
              / {overview.totalGroups} {unit}
            </span>
          </p>
          <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-neutral-100">
            <div
              className="h-full rounded-full bg-[#7a1228] transition-all"
              style={{ width: `${responsePct}%` }}
            />
          </div>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-neutral-500">ยังไม่ได้แจ้งยอด</p>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <p className="text-3xl font-semibold tabular-nums tracking-tight text-neutral-950">
              {silentCount}{" "}
              <span className="text-sm font-normal text-neutral-400">{unit}</span>
            </p>
            {silentCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  setActiveTab("groups");
                  setFilter("silent");
                }}
                className="text-xs font-medium text-[#7a1228] hover:underline"
              >
                ดูที่ยังเงียบ →
              </button>
            )}
          </div>
          {hiddenCount > 0 && (
            <p className="mt-1 text-xs text-neutral-400">ซ่อนไว้ {hiddenCount} {unit}</p>
          )}
        </div>
      </div>

      {/* Minimal Underline Tabs */}
      <div className="flex gap-5 overflow-x-auto border-b border-neutral-200/80">
        {(
          [
            { key: "groups", label: `เช็กยอดตาม${unit}`, icon: Users },
            { key: "line", label: "ข้อความ LINE", icon: MessageSquareText },
            { key: "tables", label: "คำนวณจัดโต๊ะ", icon: Calculator },
            { key: "audit", label: `ประวัติ (${auditLogs.length})`, icon: History },
            { key: "feedback", label: `Feedback (${feedbacks.length})`, icon: Smile },
          ] as const
        ).map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => setActiveTab(key)}
            className={`relative inline-flex shrink-0 items-center gap-1.5 pb-3 text-sm font-medium transition-colors ${
              activeTab === key
                ? "text-neutral-950 after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-[#7a1228]"
                : "text-neutral-500 hover:text-neutral-900"
            }`}
          >
            <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: Groups Headcount Tracker */}
      {activeTab === "groups" && (
        <div key="tab-groups" className="animate-fade-up space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-56">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={`ค้นหา${unit}, ตัวแทน...`}
                  className="h-9 w-full rounded-lg border border-neutral-200 bg-white pl-8 pr-3 text-sm outline-none focus:border-[#7a1228]"
                />
              </div>

              <div className="flex items-center rounded-lg bg-neutral-100 p-0.5">
                {(
                  [
                    { k: "all", label: `ทั้งหมด (${activeSummaries.length})` },
                    { k: "silent", label: `ยังเงียบ (${silentCount})` },
                    { k: "active", label: `แจ้งแล้ว (${overview.respondedGroups})` },
                    { k: "hidden", label: `ซ่อน (${hiddenCount})` },
                  ] as const
                ).map(({ k, label }) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setFilter(k)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-all ${
                      filter === k
                        ? "bg-white text-neutral-950 shadow-2xs"
                        : "text-neutral-500 hover:text-neutral-900"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleAddEventGroup} className="flex items-center gap-2">
              <input
                value={newGroupLabel}
                onChange={(e) => setNewGroupLabel(e.target.value)}
                placeholder={`เพิ่ม${unit}เฉพาะงานนี้...`}
                disabled={isPending}
                className="h-9 w-44 rounded-lg border border-neutral-200 bg-white px-3 text-sm outline-none focus:border-[#7a1228]"
              />
              <button
                type="submit"
                disabled={isPending || !newGroupLabel.trim()}
                className="inline-flex h-9 items-center gap-1 rounded-lg bg-[#7a1228] px-3 text-xs font-medium text-white transition-all hover:bg-[#610d1f] active:scale-[0.98] disabled:opacity-50"
              >
                {pendingKey === "add-group" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Plus className="h-3.5 w-3.5" />
                )}
                เพิ่ม
              </button>
            </form>
          </div>

          <div className="overflow-x-auto rounded-xl border border-neutral-200/80 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
            {filteredSummaries.length === 0 ? (
              <div className="p-12 text-center text-sm text-neutral-400">
                ไม่พบรายการ{unit}ที่ตรงเงื่อนไข
              </div>
            ) : (
              <table className="w-full min-w-[780px] text-left text-sm">
                <thead className="border-b border-neutral-200/80 bg-neutral-50/70 text-xs font-medium text-neutral-500">
                  <tr>
                    <th className="px-4 py-3">{unit}</th>
                    <th className="px-4 py-3">จำนวนคน (กด Enter เพื่อบันทึก)</th>
                    <th className="px-4 py-3">สถานะ</th>
                    <th className="px-4 py-3">หมายเหตุ</th>
                    <th className="px-4 py-3">ตัวแทน{unit}</th>
                    <th className="px-4 py-3 text-right">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {filteredSummaries.map((row) => {
                    const draftVal =
                      quickValues[row.event_group_id] ?? String(row.current_headcount);
                    const isDirty =
                      quickValues[row.event_group_id] !== undefined &&
                      Number(quickValues[row.event_group_id]) !== row.current_headcount;
                    const isEditing = editingGroupId === row.event_group_id;
                    const followCopyKey = `followup-${row.event_group_id}`;
                    const isSavingQuick = pendingKey === `quick-${row.event_group_id}`;
                    const isSavingInfo = pendingKey === `info-${row.event_group_id}`;
                    const isTogglingVis = pendingKey === `vis-${row.event_group_id}`;

                    return (
                      <tr
                        key={row.event_group_id}
                        className={`transition-colors hover:bg-neutral-50/70 ${
                          !row.is_active ? "opacity-55" : ""
                        }`}
                      >
                        <td className="px-4 py-3">
                          {isEditing ? (
                            <input
                              value={groupLabelDraft}
                              onChange={(e) => setGroupLabelDraft(e.target.value)}
                              className="h-8 w-36 rounded-md border border-neutral-300 px-2 text-xs font-medium"
                            />
                          ) : (
                            <div>
                              <p className="font-medium text-neutral-950">{row.label}</p>
                              <p className="font-mono text-[11px] text-neutral-400">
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
                              className="h-8 w-20 rounded-md border border-neutral-200 bg-white px-2 text-center font-semibold tabular-nums text-neutral-950 outline-none focus:border-[#7a1228] focus:ring-2 focus:ring-[#7a1228]/15"
                            />
                            <span className="text-xs text-neutral-400">คน</span>
                            {(isDirty || isSavingQuick) && (
                              <button
                                type="button"
                                disabled={isPending}
                                onClick={() => handleQuickSave(row)}
                                className="animate-fade-in inline-flex h-8 items-center gap-1 rounded-md bg-[#7a1228] px-2.5 text-xs font-medium text-white hover:bg-[#610d1f] disabled:opacity-60"
                              >
                                {isSavingQuick ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <Save className="h-3 w-3" />
                                )}
                                บันทึก
                              </button>
                            )}
                          </div>
                        </td>

                        <td className="px-4 py-3">
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-600">
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                row.current_headcount > 0
                                  ? "bg-[#7a1228]"
                                  : "bg-neutral-300"
                              }`}
                            />
                            {row.current_headcount > 0 ? "แจ้งแล้ว" : "ยังไม่แจ้ง"}
                          </span>
                        </td>

                        <td className="max-w-[190px] px-4 py-3 text-xs text-neutral-600">
                          {row.latest_note ? (
                            <p className="truncate" title={row.latest_note}>
                              {row.latest_note}
                            </p>
                          ) : (
                            <span className="text-neutral-300">—</span>
                          )}
                          {row.latest_reporter_name && (
                            <p className="mt-0.5 text-[11px] text-neutral-400">
                              {row.latest_reporter_name}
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
                                className="h-7 rounded border border-neutral-300 px-2 text-xs"
                              />
                              <input
                                value={repContactDraft}
                                onChange={(e) => setRepContactDraft(e.target.value)}
                                placeholder="เบอร์ / LINE"
                                className="h-7 rounded border border-neutral-300 px-2 text-xs"
                              />
                              <div className="flex gap-1">
                                <button
                                  type="button"
                                  disabled={isPending}
                                  onClick={() => handleSaveGroupInfo(row.event_group_id)}
                                  className="inline-flex items-center gap-1 rounded bg-[#7a1228] px-2 py-1 text-[11px] font-medium text-white disabled:opacity-60"
                                >
                                  {isSavingInfo && <Loader2 className="h-2.5 w-2.5 animate-spin" />}
                                  บันทึก
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingGroupId(null)}
                                  className="rounded bg-neutral-100 px-2 py-1 text-[11px] text-neutral-600"
                                >
                                  ยกเลิก
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <p className="font-medium text-neutral-800">
                                  {row.rep_name ?? "—"}
                                </p>
                                {row.rep_contact && (
                                  <p className="text-neutral-400">{row.rep_contact}</p>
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
                                className="rounded p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700"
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
                                className="inline-flex h-7 items-center gap-1.5 rounded-md border border-neutral-200 bg-white px-2.5 text-xs font-medium text-neutral-600 transition-all hover:border-[#7a1228] hover:text-[#7a1228] active:scale-[0.97]"
                              >
                                {copiedKey === followCopyKey ? (
                                  <>
                                    <Check className="h-3 w-3 text-[#7a1228]" />
                                    คัดลอกแล้ว
                                  </>
                                ) : (
                                  <>
                                    <Copy className="h-3 w-3" />
                                    ทักตาม
                                  </>
                                )}
                              </button>
                            )}

                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() => handleToggleGroupActive(row)}
                              title={row.is_active ? `ซ่อน${unit}นี้` : `แสดง${unit}นี้กลับ`}
                              className="inline-flex h-7 items-center gap-1 rounded-md border border-neutral-200 bg-white px-2 text-xs text-neutral-400 transition-colors hover:bg-neutral-50 hover:text-neutral-800 disabled:opacity-50"
                            >
                              {isTogglingVis ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : row.is_active ? (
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

      {/* TAB 2: LINE Message Generator */}
      {activeTab === "line" && (
        <div key="tab-line" className="animate-fade-up grid gap-5 lg:grid-cols-3">
          <div className="flex flex-col rounded-xl border border-neutral-200/80 bg-white p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-neutral-950">1. ประกาศเปิดรับยอด</h2>
                <p className="text-xs text-neutral-400">ส่งเข้ากลุ่มรวมทุก{unit}</p>
              </div>
              <button
                type="button"
                onClick={() => copyText("tpl1", announcementMsg)}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#7a1228] px-3 text-xs font-medium text-white hover:bg-[#610d1f]"
              >
                {copiedKey === "tpl1" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedKey === "tpl1" ? "คัดลอกแล้ว" : "Copy"}
              </button>
            </div>
            <textarea
              readOnly
              value={announcementMsg}
              rows={13}
              className="w-full flex-1 rounded-lg border border-neutral-200 bg-neutral-50/70 p-3 text-xs leading-relaxed text-neutral-700 outline-none"
            />
          </div>

          <div className="flex flex-col rounded-xl border border-neutral-200/80 bg-white p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-neutral-950">2. ทักตามตัวแทน{unit}</h2>
                <p className="text-xs text-neutral-400">ลิงก์ล็อก{unit}อัตโนมัติ</p>
              </div>
              <button
                type="button"
                disabled={!followUpMsg}
                onClick={() => copyText("tpl2", followUpMsg)}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#7a1228] px-3 text-xs font-medium text-white hover:bg-[#610d1f] disabled:opacity-50"
              >
                {copiedKey === "tpl2" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedKey === "tpl2" ? "คัดลอกแล้ว" : "Copy"}
              </button>
            </div>
            <select
              value={selectedGroupRow?.event_group_id ?? ""}
              onChange={(e) => setSelectedFollowUpGroupId(e.target.value)}
              className="mb-3 h-9 w-full rounded-lg border border-neutral-200 bg-white px-2.5 text-sm outline-none focus:border-[#7a1228]"
            >
              {activeSummaries.map((s) => (
                <option key={s.event_group_id} value={s.event_group_id}>
                  {s.label} ({s.current_headcount} คน)
                  {s.rep_name ? ` — ${s.rep_name}` : ""}
                </option>
              ))}
            </select>
            <textarea
              readOnly
              value={followUpMsg}
              rows={10}
              className="w-full flex-1 rounded-lg border border-neutral-200 bg-neutral-50/70 p-3 text-xs leading-relaxed text-neutral-700 outline-none"
            />
          </div>

          <div className="flex flex-col rounded-xl border border-neutral-200/80 bg-white p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-neutral-950">3. สรุปยอด Real-time</h2>
                <p className="text-xs text-neutral-400">แสดงเฉพาะ{unit}ที่มียอด</p>
              </div>
              <button
                type="button"
                onClick={() => copyText("tpl3", summaryMsg)}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#7a1228] px-3 text-xs font-medium text-white hover:bg-[#610d1f]"
              >
                {copiedKey === "tpl3" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedKey === "tpl3" ? "คัดลอกแล้ว" : "Copy"}
              </button>
            </div>
            <textarea
              readOnly
              value={summaryMsg}
              rows={13}
              className="w-full flex-1 rounded-lg border border-neutral-200 bg-neutral-50/70 p-3 text-xs leading-relaxed text-neutral-700 outline-none"
            />
          </div>
        </div>
      )}

      {/* TAB 3: Optional Post-Headcount Table Calculator */}
      {activeTab === "tables" && (
        <div key="tab-tables" className="animate-fade-up space-y-5">
          <div className="rounded-xl border border-neutral-200/80 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold text-neutral-950">
                  คำนวณจัดโต๊ะจากยอดผู้เข้าร่วมปัจจุบัน
                </h2>
                <p className="mt-0.5 text-xs text-neutral-500">
                  เครื่องมือเสริมสำหรับทดลองคำนวณจำนวนโต๊ะหลังจากทราบยอดคนแล้ว
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-xs text-neutral-500">คนต่อโต๊ะ:</span>
                {[8, 10, 12].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setCalcSeatsPerTable(preset)}
                    className={`h-8 rounded-lg border px-3 text-xs font-medium tabular-nums transition-colors ${
                      calcSeatsPerTable === preset
                        ? "border-[#7a1228] bg-[#7a1228] text-white"
                        : "border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50"
                    }`}
                  >
                    {preset}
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
                  className="h-8 w-14 rounded-lg border border-neutral-200 bg-white text-center text-xs font-semibold tabular-nums text-neutral-950 outline-none focus:border-[#7a1228]"
                />
              </div>
            </div>

            <div className="mt-5 grid divide-y divide-neutral-100 rounded-lg border border-neutral-200/70 bg-neutral-50/50 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              <div className="p-4">
                <p className="text-xs text-neutral-500">ประมาณการโต๊ะรวม</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums text-[#7a1228]">
                  {overview.combinedTablesCeil === overview.perGroupTablesCeil
                    ? `${overview.combinedTablesCeil}`
                    : `${overview.combinedTablesCeil}–${overview.perGroupTablesCeil}`}{" "}
                  <span className="text-xs font-normal text-neutral-400">โต๊ะ</span>
                </p>
              </div>
              <div className="p-4">
                <p className="text-xs text-neutral-500">โต๊ะเต็มแยกตาม{unit}</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums text-neutral-950">
                  {overview.dedicatedFullTables}{" "}
                  <span className="text-xs font-normal text-neutral-400">โต๊ะ</span>
                </p>
              </div>
              <div className="p-4">
                <p className="text-xs text-neutral-500">เศษที่นั่งรวม</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums text-neutral-950">
                  {overview.totalRemainderSeats}{" "}
                  <span className="text-xs font-normal text-neutral-400">คน</span>
                </p>
              </div>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-neutral-200/80 bg-white">
            <div className="flex items-center justify-between border-b border-neutral-100 px-5 py-3.5">
              <h3 className="text-sm font-semibold text-neutral-900">
                แยกตาม{unit}ที่มียอด ({activeRespondedGroups.length})
              </h3>
              <button
                type="button"
                disabled={activeRespondedGroups.length === 0}
                onClick={() => copyText("table-plan", tablePlanCopyText)}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#7a1228] px-3 text-xs font-medium text-white hover:bg-[#610d1f] disabled:opacity-50"
              >
                {copiedKey === "table-plan" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedKey === "table-plan" ? "คัดลอกแล้ว" : "Copy สรุปโต๊ะ"}
              </button>
            </div>

            {activeRespondedGroups.length === 0 ? (
              <div className="p-10 text-center text-sm text-neutral-400">
                ยังไม่มี{unit}ที่แจ้งยอดเข้ามา
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-neutral-200/80 bg-neutral-50/70 text-xs font-medium text-neutral-500">
                    <tr>
                      <th className="px-4 py-3">{unit}</th>
                      <th className="px-4 py-3">จำนวนคน</th>
                      <th className="px-4 py-3">โต๊ะเต็ม</th>
                      <th className="px-4 py-3">เศษ</th>
                      <th className="px-4 py-3">สรุป</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {activeRespondedGroups.map((row) => {
                      const calc = calculateTables(row.current_headcount, calcSeatsPerTable);
                      return (
                        <tr key={row.event_group_id} className="hover:bg-neutral-50/60">
                          <td className="px-4 py-3 font-medium text-neutral-950">{row.label}</td>
                          <td className="px-4 py-3 tabular-nums text-neutral-700">
                            {row.current_headcount.toLocaleString("th-TH")} คน
                          </td>
                          <td className="px-4 py-3 tabular-nums text-neutral-600">{calc.fullTables}</td>
                          <td className="px-4 py-3 tabular-nums text-neutral-500">
                            {calc.remainder > 0 ? `${calc.remainder} คน` : "—"}
                          </td>
                          <td className="px-4 py-3 text-xs font-medium text-[#7a1228]">
                            {calc.displayText}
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
        <div key="tab-audit" className="animate-fade-up overflow-x-auto rounded-xl border border-neutral-200/80 bg-white">
          {auditLogs.length === 0 ? (
            <div className="p-12 text-center text-sm text-neutral-400">
              ยังไม่มีประวัติการแจ้งยอดในงานนี้
            </div>
          ) : (
            <table className="w-full min-w-[740px] text-left text-sm">
              <thead className="border-b border-neutral-200/80 bg-neutral-50/70 text-xs font-medium text-neutral-500">
                <tr>
                  <th className="px-4 py-3">เวลา</th>
                  <th className="px-4 py-3">{unit}</th>
                  <th className="px-4 py-3">การเปลี่ยนแปลง</th>
                  <th className="px-4 py-3">ผู้แจ้ง</th>
                  <th className="px-4 py-3">หมายเหตุ</th>
                  <th className="px-4 py-3 text-right">ย้อนกลับ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {auditLogs.map((log) => {
                  const prevTotal = Math.max(0, log.resulting_total - log.delta);
                  const isLatestForGroup =
                    latestReportIdByGroup.get(log.event_group_id) === log.id;
                  const grpLabel =
                    groupMap.get(log.event_group_id)?.label ?? "-";

                  return (
                    <tr key={log.id} className="hover:bg-neutral-50/60">
                      <td className="whitespace-nowrap px-4 py-3 text-xs tabular-nums text-neutral-400">
                        {formatThaiDateTime(log.created_at)}
                      </td>
                      <td className="px-4 py-3 font-medium text-neutral-950">
                        {grpLabel}
                      </td>
                      <td className="px-4 py-3 tabular-nums">
                        <span className="text-neutral-400">{prevTotal}</span>
                        <span className="mx-1.5 text-neutral-300">→</span>
                        <span className="font-semibold text-neutral-950">
                          {log.resulting_total} คน
                        </span>
                        <span
                          className={`ml-2 text-xs font-medium ${
                            log.delta > 0
                              ? "text-[#7a1228]"
                              : "text-neutral-500"
                          }`}
                        >
                          ({log.delta > 0 ? `+${log.delta}` : log.delta})
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <span className="mr-1.5 rounded bg-neutral-100 px-1.5 py-0.5 font-medium text-neutral-600">
                          {log.source === "staff" ? "เจ้าหน้าที่" : "สมาชิก"}
                        </span>
                        <span className="text-neutral-800">
                          {log.reporter_name ?? "—"}
                        </span>
                      </td>
                      <td className="max-w-[200px] truncate px-4 py-3 text-xs text-neutral-500">
                        {log.note ?? "—"}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {isLatestForGroup ? (
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleRevert(log)}
                            className="inline-flex h-7 items-center gap-1 rounded-md border border-neutral-200 bg-white px-2.5 text-xs font-medium text-neutral-600 hover:border-[#7a1228] hover:text-[#7a1228] disabled:opacity-50"
                          >
                            {pendingKey === `revert-${log.id}` ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <RotateCcw className="h-3 w-3" />
                            )}
                            Revert
                          </button>
                        ) : (
                          <span className="text-xs text-neutral-300">—</span>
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
        <div key="tab-feedback" className="animate-fade-up space-y-4">
          <div className="grid divide-y divide-neutral-200/80 overflow-hidden rounded-xl border border-neutral-200/80 bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            <div className="p-4">
              <p className="text-xs text-neutral-500">ง่ายมาก</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-[#7a1228]">
                {feedbackCounts.easy}
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs text-neutral-500">พอใช้ได้</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-neutral-950">
                {feedbackCounts.ok}
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs text-neutral-500">ยังงงอยู่</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-neutral-500">
                {feedbackCounts.hard}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-neutral-200/80 bg-white">
            {feedbacks.length === 0 ? (
              <div className="p-12 text-center text-sm text-neutral-400">
                ยังไม่มีข้อเสนอแนะสำหรับงานนี้
              </div>
            ) : (
              <ul className="divide-y divide-neutral-100">
                {feedbacks.map((f) => (
                  <li key={f.id} className="flex items-start justify-between gap-4 px-5 py-3.5">
                    <div>
                      <span className="text-sm font-medium text-neutral-900">
                        {f.rating === "easy"
                          ? "ง่ายมาก"
                          : f.rating === "ok"
                            ? "พอใช้ได้"
                            : "ยังงงอยู่"}
                      </span>
                      {f.comment && (
                        <p className="mt-0.5 text-sm text-neutral-500">{f.comment}</p>
                      )}
                    </div>
                    <span className="whitespace-nowrap text-xs tabular-nums text-neutral-400">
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
