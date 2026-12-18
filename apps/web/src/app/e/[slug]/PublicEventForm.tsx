"use client";

import { useMemo, useState, useTransition } from "react";
import {
  CheckCircle2,
  Minus,
  Plus,
  Phone,
  CalendarDays,
  MapPin,
  Users,
  AlertCircle,
  RotateCcw,
  Loader2,
  Search,
} from "lucide-react";
import { calculateTables, formatEventDate } from "@nab-toh/core";
import type { EventRow } from "@nab-toh/db";
import {
  submitPublicFeedbackAction,
  submitPublicHeadcountAction,
} from "./actions";

export interface PublicGroupInfo {
  id: string;
  code: string;
  label: string;
  current_headcount: number;
  latest_reporter_name: string | null;
}

interface Props {
  event: EventRow;
  groups: PublicGroupInfo[];
  initialGroupId: string | null;
}

interface GroupChunk {
  label: string;
  items: PublicGroupInfo[];
}

function buildChunks(groups: PublicGroupInfo[], chunkSize = 10): GroupChunk[] {
  const chunks: GroupChunk[] = [];
  for (let i = 0; i < groups.length; i += chunkSize) {
    const slice = groups.slice(i, i + chunkSize);
    chunks.push({
      label: `${i + 1}–${i + slice.length}`,
      items: slice,
    });
  }
  return chunks;
}

export function PublicEventForm({ event, groups, initialGroupId }: Props) {
  const unit = event.group_unit_label?.trim() || "กลุ่ม";
  const isLargeList = groups.length > 15;

  const groupMap = useMemo(() => {
    const map = new Map<string, PublicGroupInfo>();
    for (const g of groups) {
      map.set(g.id, g);
    }
    return map;
  }, [groups]);

  const chunks = useMemo(() => buildChunks(groups, 10), [groups]);

  const validInitialGroup =
    initialGroupId !== null && groupMap.has(initialGroupId)
      ? initialGroupId
      : null;

  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(
    validInitialGroup
  );
  const [lockedByParam, setLockedByParam] = useState<boolean>(
    validInitialGroup !== null
  );
  const [activeChunkIdx, setActiveChunkIdx] = useState<number>(0);
  const [searchQuery, setSearchQuery] = useState<string>("");

  const [mode, setMode] = useState<"add" | "set_total">("add");
  const [amount, setAmount] = useState<number>(1);
  const [note, setNote] = useState("");
  const [reporterName, setReporterName] = useState("");
  const [reporterPhone, setReporterPhone] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [submittedResult, setSubmittedResult] = useState<{
    groupLabel: string;
    resultingTotal: number;
    delta: number;
  } | null>(null);

  const [feedbackRating, setFeedbackRating] = useState<
    "easy" | "ok" | "hard" | null
  >(null);
  const [feedbackComment, setFeedbackComment] = useState("");
  const [feedbackSent, setFeedbackSent] = useState(false);

  const [isPending, startTransition] = useTransition();

  const selectedGroup =
    selectedGroupId !== null ? groupMap.get(selectedGroupId) ?? null : null;

  const currentCount = selectedGroup?.current_headcount ?? 0;
  const previewTotal =
    mode === "add"
      ? currentCount + Math.max(0, amount)
      : Math.max(0, amount);
  const previewCalc = calculateTables(previewTotal, event.seats_per_table);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const displayedGroups = useMemo(() => {
    if (normalizedQuery) {
      return groups.filter(
        (g) =>
          g.label.toLowerCase().includes(normalizedQuery) ||
          g.code.toLowerCase().includes(normalizedQuery)
      );
    }
    if (isLargeList) {
      return chunks[activeChunkIdx]?.items ?? groups;
    }
    return groups;
  }, [groups, normalizedQuery, isLargeList, chunks, activeChunkIdx]);

  function selectGroup(group: PublicGroupInfo) {
    setError(null);
    setSelectedGroupId(group.id);
    setMode("add");
    setAmount(1);
  }

  function handleSearchQuickSelect() {
    if (!normalizedQuery) return;
    const exact = groups.find(
      (g) =>
        g.code.toLowerCase() === normalizedQuery ||
        g.label.toLowerCase() === normalizedQuery
    );
    if (exact) {
      selectGroup(exact);
      return;
    }
    if (displayedGroups.length === 1 && displayedGroups[0]) {
      selectGroup(displayedGroups[0]);
      return;
    }
    if (displayedGroups.length === 0) {
      setError(`ไม่พบ${unit} "${searchQuery.trim()}" ในงานนี้ กรุณาลองค้นหาใหม่`);
    }
  }

  function handleSwitchMode(nextMode: "add" | "set_total") {
    setMode(nextMode);
    setError(null);
    if (nextMode === "add") {
      setAmount(1);
    } else {
      setAmount(currentCount);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedGroup) return;

    setError(null);
    startTransition(async () => {
      const res = await submitPublicHeadcountAction({
        eventId: event.id,
        eventSlug: event.slug,
        eventGroupId: selectedGroup.id,
        actionType: mode,
        amount,
        note,
        reporterName,
        reporterPhone,
      });

      if (!res.ok) {
        setError(res.error ?? "บันทึกข้อมูลไม่สำเร็จ กรุณาลองใหม่");
      } else {
        setSubmittedResult({
          groupLabel: selectedGroup.label,
          resultingTotal: res.resultingTotal ?? previewTotal,
          delta: res.delta ?? 0,
        });
      }
    });
  }

  function handleSendFeedback(rating: "easy" | "ok" | "hard") {
    setFeedbackRating(rating);
    if (rating === "easy" && !feedbackComment.trim()) {
      startTransition(async () => {
        await submitPublicFeedbackAction({ eventId: event.id, rating });
        setFeedbackSent(true);
      });
    }
  }

  function handleSubmitFeedbackForm(e: React.FormEvent) {
    e.preventDefault();
    if (!feedbackRating) return;
    startTransition(async () => {
      await submitPublicFeedbackAction({
        eventId: event.id,
        rating: feedbackRating,
        comment: feedbackComment,
      });
      setFeedbackSent(true);
    });
  }

  // 1. Cutoff State (Event Closed)
  if (event.status === "closed") {
    return (
      <div className="mx-auto max-w-xl px-4 py-8">
        <EventHeader event={event} />
        <div className="mt-6 rounded-3xl border-2 border-amber-300 bg-amber-50 p-7 text-center shadow-sm">
          <AlertCircle className="mx-auto h-12 w-12 text-amber-700" />
          <h2 className="mt-4 text-2xl font-bold text-slate-900">
            ปิดรับแจ้งยอดออนไลน์แล้ว
          </h2>
          <p className="mt-3 text-xl leading-relaxed text-slate-800">
            {event.staff_contact
              ? "หากต้องการเพิ่มหรือเปลี่ยนแปลงจำนวนผู้เข้าร่วม กรุณาติดต่อเจ้าหน้าที่โดยตรงที่"
              : "หากต้องการเพิ่มหรือเปลี่ยนแปลงจำนวนผู้เข้าร่วม กรุณาติดต่อเจ้าหน้าที่โดยตรง"}
          </p>
          {event.staff_contact && (
            <div className="mt-5 inline-flex items-center gap-2.5 rounded-2xl bg-white px-6 py-4 text-xl font-bold text-emerald-800 shadow-sm">
              <Phone className="h-6 w-6 shrink-0" />
              <span>{event.staff_contact}</span>
            </div>
          )}
        </div>
      </div>
    );
  }

  // 2. Success Screen + 1-Line Feedback
  if (submittedResult) {
    const finalCalc = calculateTables(
      submittedResult.resultingTotal,
      event.seats_per_table
    );

    return (
      <div className="mx-auto max-w-xl px-4 py-8">
        <EventHeader event={event} />

        <div className="mt-6 rounded-3xl border-2 border-emerald-500 bg-white p-7 text-center shadow-md">
          <CheckCircle2 className="mx-auto h-16 w-16 text-emerald-600" />
          <h2 className="mt-4 text-2xl font-bold text-slate-900">
            บันทึกยอดเรียบร้อยแล้วครับ!
          </h2>
          <p className="mt-3 text-xl text-slate-700">
            ยอดล่าสุดของ{" "}
            <span className="font-bold text-slate-900">
              {submittedResult.groupLabel}
            </span>
          </p>

          <div className="mt-4 rounded-2xl bg-emerald-50 px-6 py-5">
            <p className="text-4xl font-extrabold text-emerald-800">
              {submittedResult.resultingTotal.toLocaleString("th-TH")} คน
            </p>
            <p className="mt-1.5 text-xl font-semibold text-emerald-700">
              ({finalCalc.displayText})
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setSubmittedResult(null);
              setNote("");
              setAmount(1);
              setMode("add");
              setFeedbackRating(null);
              setFeedbackComment("");
              setFeedbackSent(false);
            }}
            className="mt-6 flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-slate-300 bg-white px-5 py-3 text-lg font-bold text-slate-800 transition hover:bg-slate-50"
          >
            <RotateCcw className="h-5 w-5" />
            แจ้งยอดเพิ่ม หรือ แก้ไขอีกครั้ง
          </button>
        </div>

        {/* 1-Line Feedback Box */}
        <div className="mt-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          {feedbackSent ? (
            <p className="text-center text-lg font-semibold text-emerald-700">
              🙏 ขอบคุณสำหรับคำแนะนำครับ!
            </p>
          ) : (
            <form onSubmit={handleSubmitFeedbackForm} className="space-y-4">
              <p className="text-center text-lg font-bold text-slate-900">
                หน้านี้ใช้งานง่ายไหมครับ? (กด 1 ปุ่มได้เลย)
              </p>
              <div className="grid grid-cols-3 gap-2.5">
                {(
                  [
                    { key: "easy", label: "😊 ง่ายมาก" },
                    { key: "ok", label: "🙂 พอใช้ได้" },
                    { key: "hard", label: "😕 งงตรงไหน" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    disabled={isPending}
                    onClick={() => handleSendFeedback(item.key)}
                    className={`min-h-[52px] rounded-2xl border-2 px-2 py-2.5 text-base font-bold transition ${
                      feedbackRating === item.key
                        ? "border-emerald-600 bg-emerald-50 text-emerald-900"
                        : "border-slate-200 bg-slate-50 text-slate-800 hover:border-slate-400"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {feedbackRating && (
                <div className="flex gap-2">
                  <input
                    value={feedbackComment}
                    onChange={(e) => setFeedbackComment(e.target.value)}
                    placeholder="บอกสั้นๆ ได้เลยครับ (ไม่บังคับ)"
                    className="min-h-[52px] flex-1 rounded-2xl border-2 border-slate-300 px-4 text-lg"
                  />
                  <button
                    type="submit"
                    disabled={isPending}
                    className="min-h-[52px] rounded-2xl bg-slate-900 px-5 text-lg font-bold text-white hover:bg-slate-800"
                  >
                    ส่ง
                  </button>
                </div>
              )}
            </form>
          )}
        </div>
      </div>
    );
  }

  // 3. Main Public Form
  return (
    <div className="mx-auto max-w-xl px-4 py-6 sm:py-8">
      <EventHeader event={event} />

      {error && (
        <div className="mt-5 flex items-start gap-3 rounded-2xl border-2 border-red-300 bg-red-50 p-4 text-lg font-medium text-red-900">
          <AlertCircle className="mt-0.5 h-6 w-6 shrink-0 text-red-600" />
          <span>{error}</span>
        </div>
      )}

      {/* STEP 1: Select Group (Adaptive UI: <=15 direct cards, >15 search + chunks) */}
      {!selectedGroup ? (
        <section className="mt-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-2xl font-bold text-slate-900">
            1. ท่านอยู่{unit}ไหนครับ?
          </h2>
          <p className="mt-1.5 text-lg text-slate-600">
            {isLargeList
              ? `พิมพ์ค้นหาชื่อ${unit} หรือกดเลือกจากรายการด้านล่างได้เลย`
              : `กดเลือก${unit}ของท่านด้านล่างได้เลย`}
          </p>

          {groups.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-dashed border-slate-300 p-6 text-center text-base text-slate-500">
              ยังไม่มีรายการ{unit}เปิดรับยอดในงานนี้ กรุณาติดต่อเจ้าหน้าที่
            </div>
          ) : (
            <>
              {isLargeList && (
                <div className="mt-5 flex gap-2.5">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => {
                        setSearchQuery(e.target.value);
                        setError(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleSearchQuickSelect();
                        }
                      }}
                      placeholder={`พิมพ์ค้นหา${unit}...`}
                      className="min-h-[56px] w-full rounded-2xl border-2 border-slate-300 pl-11 pr-4 text-xl font-bold text-slate-900 outline-none focus:border-emerald-600"
                    />
                  </div>
                  {normalizedQuery && (
                    <button
                      type="button"
                      onClick={handleSearchQuickSelect}
                      className="min-h-[56px] rounded-2xl bg-emerald-600 px-5 text-lg font-bold text-white transition hover:bg-emerald-700"
                    >
                      เลือก
                    </button>
                  )}
                </div>
              )}

              {/* Range Chunk Tabs for Large Lists (when not searching) */}
              {isLargeList && !normalizedQuery && chunks.length > 1 && (
                <div className="mt-6">
                  <p className="mb-2.5 text-base font-bold text-slate-700">
                    หรือกดเลือกช่วงลำดับ:
                  </p>
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                    {chunks.map((chunk, idx) => (
                      <button
                        key={chunk.label}
                        type="button"
                        onClick={() => setActiveChunkIdx(idx)}
                        className={`min-h-[48px] rounded-xl border-2 px-2 py-2 text-base font-bold transition ${
                          activeChunkIdx === idx
                            ? "border-emerald-600 bg-emerald-600 text-white"
                            : "border-slate-200 bg-slate-50 text-slate-800 hover:border-emerald-400"
                        }`}
                      >
                        {chunk.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Group Buttons Grid */}
              {displayedGroups.length === 0 ? (
                <p className="mt-5 rounded-2xl bg-slate-50 p-5 text-center text-base text-slate-500">
                  ไม่พบ{unit}ที่ตรงกับ &quot;{searchQuery}&quot;
                </p>
              ) : isLargeList ? (
                <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {displayedGroups.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => selectGroup(g)}
                      className="flex min-h-[60px] flex-col items-center justify-center rounded-2xl border-2 border-slate-200 bg-white px-3 py-2.5 text-center transition hover:border-emerald-600 hover:bg-emerald-50"
                    >
                      <span className="text-lg font-bold text-slate-900">
                        {g.label}
                      </span>
                      {g.current_headcount > 0 && (
                        <span className="text-xs font-semibold text-emerald-700">
                          ({g.current_headcount} คน)
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="mt-5 space-y-2.5">
                  {displayedGroups.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => selectGroup(g)}
                      className="flex min-h-[64px] w-full items-center justify-between gap-3 rounded-2xl border-2 border-slate-200 bg-white px-5 py-3.5 text-left transition hover:border-emerald-600 hover:bg-emerald-50"
                    >
                      <span className="text-xl font-bold text-slate-900">
                        {g.label}
                      </span>
                      <span
                        className={`shrink-0 rounded-full px-3 py-1 text-sm font-bold ${
                          g.current_headcount > 0
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {g.current_headcount > 0
                          ? `${g.current_headcount} คน`
                          : "ยังไม่มีผู้แจ้ง"}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </section>
      ) : (
        /* STEP 2 & 3: Selected Group -> Mode + Count + Confirm */
        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          {/* Selected Group & Current Count Card */}
          <div className="rounded-3xl border-2 border-emerald-600 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <div>
                <span className="inline-flex rounded-full bg-emerald-100 px-3 py-1 text-base font-bold text-emerald-800">
                  {selectedGroup.label}
                </span>
                <p className="mt-3 text-xl font-bold text-slate-900">
                  ปัจจุบันแจ้งไว้{" "}
                  <span className="text-2xl text-emerald-700">
                    {selectedGroup.current_headcount} คน
                  </span>
                </p>
                {selectedGroup.latest_reporter_name && (
                  <p className="mt-1 text-base text-slate-600">
                    (อัปเดตล่าสุดโดย {selectedGroup.latest_reporter_name})
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  setSelectedGroupId(null);
                  setLockedByParam(false);
                }}
                className="min-h-[48px] shrink-0 rounded-xl border-2 border-slate-300 px-4 py-2 text-base font-bold text-slate-700 hover:bg-slate-50"
              >
                {lockedByParam ? `เปลี่ยน${unit}` : `เลือก${unit}อื่น`}
              </button>
            </div>
          </div>

          {/* Mode Toggle */}
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="mb-3 text-xl font-bold text-slate-900">
              ต้องการแจ้งแบบไหนครับ?
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => handleSwitchMode("add")}
                className={`min-h-[64px] rounded-2xl border-2 p-4 text-left transition ${
                  mode === "add"
                    ? "border-emerald-600 bg-emerald-50 text-emerald-950"
                    : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                }`}
              >
                <p className="text-xl font-bold">➕ เพิ่มจำนวนคน</p>
                <p className="mt-1 text-base text-slate-600">
                  แจ้งเพิ่มเฉพาะตัวเอง / กลุ่มเพื่อน
                </p>
              </button>

              <button
                type="button"
                onClick={() => handleSwitchMode("set_total")}
                className={`min-h-[64px] rounded-2xl border-2 p-4 text-left transition ${
                  mode === "set_total"
                    ? "border-emerald-600 bg-emerald-50 text-emerald-950"
                    : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                }`}
              >
                <p className="text-xl font-bold">✏️ แก้ไขยอดรวมทั้ง{unit}</p>
                <p className="mt-1 text-base text-slate-600">
                  สำหรับตัวแทน{unit}ที่รวมยอดมาแล้ว
                </p>
              </button>
            </div>

            {/* Big +/- Stepper */}
            <div className="mt-6">
              <label
                htmlFor="headcount-input"
                className="mb-2 block text-xl font-bold text-slate-900"
              >
                {mode === "add"
                  ? "จำนวนคนที่จะเพิ่ม (+):"
                  : `ยอดรวมใหม่ทั้งหมดของ ${selectedGroup.label}:`}
              </label>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    setAmount((prev) =>
                      Math.max(mode === "add" ? 1 : 0, prev - 1)
                    )
                  }
                  aria-label="ลดจำนวน"
                  className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border-2 border-slate-300 bg-slate-50 text-slate-900 active:scale-95"
                >
                  <Minus className="h-7 w-7" />
                </button>

                <input
                  id="headcount-input"
                  type="number"
                  inputMode="numeric"
                  min={mode === "add" ? 1 : 0}
                  max={5000}
                  value={amount}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setAmount(
                      Number.isFinite(val) && val >= 0 ? Math.floor(val) : 0
                    );
                  }}
                  className="h-16 w-full rounded-2xl border-2 border-slate-300 bg-white text-center text-3xl font-extrabold text-slate-900 outline-none focus:border-emerald-600"
                />

                <button
                  type="button"
                  onClick={() => setAmount((prev) => prev + 1)}
                  aria-label="เพิ่มจำนวน"
                  className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border-2 border-emerald-600 bg-emerald-50 text-emerald-800 active:scale-95"
                >
                  <Plus className="h-7 w-7" />
                </button>
              </div>

              {/* Live Preview */}
              <div className="mt-4 rounded-2xl bg-slate-100 p-4 text-center">
                <p className="text-lg text-slate-700">
                  หลังกดยืนยัน{" "}
                  <span className="font-bold text-slate-900">
                    {selectedGroup.label}
                  </span>{" "}
                  จะมียอดรวม{" "}
                  <span className="text-2xl font-extrabold text-emerald-700">
                    {previewTotal} คน
                  </span>
                </p>
                <p className="mt-0.5 text-base font-semibold text-slate-600">
                  ({previewCalc.displayText})
                </p>
              </div>
            </div>
          </div>

          {/* Optional Fields */}
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="mb-4 text-lg font-bold text-slate-900">
              ข้อมูลเพิ่มเติม (ไม่บังคับกรอก)
            </p>
            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-base font-semibold text-slate-700">
                  ชื่อผู้แจ้ง
                </label>
                <input
                  value={reporterName}
                  onChange={(e) => setReporterName(e.target.value)}
                  placeholder="เช่น คุณสมชาย"
                  className="min-h-[52px] w-full rounded-2xl border-2 border-slate-300 px-4 text-lg outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-base font-semibold text-slate-700">
                  เบอร์โทรติดต่อกลับ
                </label>
                <input
                  type="tel"
                  inputMode="tel"
                  value={reporterPhone}
                  onChange={(e) => setReporterPhone(e.target.value)}
                  placeholder="เช่น 081-234-5678"
                  className="min-h-[52px] w-full rounded-2xl border-2 border-slate-300 px-4 text-lg outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-base font-semibold text-slate-700">
                  หมายเหตุถึงเจ้าหน้าที่
                </label>
                <input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="เช่น ขอโต๊ะใกล้เวที, มีผู้สูงอายุใช้รถเข็น"
                  className="min-h-[52px] w-full rounded-2xl border-2 border-slate-300 px-4 text-lg outline-none focus:border-emerald-600"
                />
              </div>
            </div>
          </div>

          {/* Big Green Confirm Button */}
          <button
            type="submit"
            disabled={isPending}
            className="flex min-h-[60px] w-full items-center justify-center gap-2.5 rounded-2xl bg-emerald-600 px-6 py-4 text-2xl font-bold text-white shadow-md transition hover:bg-emerald-700 active:scale-[0.99] disabled:opacity-60"
          >
            {isPending && <Loader2 className="h-6 w-6 animate-spin" />}
            {isPending ? "กำลังบันทึกยอด..." : "ยืนยันการแจ้งยอด"}
          </button>
        </form>
      )}

      {/* Footer Contact */}
      {event.staff_contact && (
        <footer className="mt-8 rounded-2xl border border-slate-200 bg-white p-5 text-center">
          <p className="text-base text-slate-600">
            หากไม่สะดวกกดแจ้งออนไลน์ สามารถโทรหรือทัก LINE แจ้งเจ้าหน้าที่ได้โดยตรง:
          </p>
          <p className="mt-1.5 text-lg font-bold text-slate-900">
            ☎️ {event.staff_contact}
          </p>
        </footer>
      )}
    </div>
  );
}

function EventHeader({ event }: { event: EventRow }) {
  return (
    <header className="rounded-3xl bg-gradient-to-br from-emerald-700 to-teal-800 p-6 text-white shadow-md">
      <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-sm font-semibold">
        <Users className="h-4 w-4" />
        แจ้งยอดจำนวนคนเพื่อจัดโต๊ะ (ไม่ต้องล็อกอิน)
      </div>
      <h1 className="mt-3 text-2xl font-extrabold leading-snug sm:text-3xl">
        {event.title}
      </h1>
      <div className="mt-4 space-y-1.5 text-lg text-emerald-50">
        <p className="flex items-center gap-2">
          <CalendarDays className="h-5 w-5 shrink-0" />
          <span>{formatEventDate(event.event_date)}</span>
        </p>
        <p className="flex items-center gap-2">
          <MapPin className="h-5 w-5 shrink-0" />
          <span>{event.venue}</span>
        </p>
      </div>
      {event.description && (
        <p className="mt-4 whitespace-pre-line rounded-2xl bg-white/10 p-3.5 text-base leading-relaxed text-emerald-50">
          {event.description}
        </p>
      )}
    </header>
  );
}
