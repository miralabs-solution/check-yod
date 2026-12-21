"use client";

import { useMemo, useState, useTransition } from "react";
import {
  Check,
  Minus,
  Plus,
  Phone,
  CalendarDays,
  MapPin,
  AlertCircle,
  RotateCcw,
  Loader2,
  Search,
  ChevronRight,
} from "lucide-react";
import { formatEventDate } from "@check-yod/core";
import type { EventRow } from "@check-yod/db";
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
      setError(`ไม่พบ${unit} "${searchQuery.trim()}" ในงานนี้`);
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
      <div className="mx-auto max-w-lg px-5 pt-10">
        <EventHeader event={event} />
        <div className="mt-8 rounded-2xl border border-neutral-200/80 bg-white p-7 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-amber-50 text-amber-700">
            <AlertCircle className="h-5 w-5" strokeWidth={1.75} />
          </div>
          <h2 className="mt-4 text-xl font-semibold tracking-tight text-neutral-950">
            ปิดรับแจ้งยอดออนไลน์แล้ว
          </h2>
          <p className="mt-2 text-base leading-relaxed text-neutral-500">
            หากต้องการเพิ่มหรือเปลี่ยนแปลงจำนวนผู้เข้าร่วม กรุณาติดต่อเจ้าหน้าที่โดยตรง
          </p>
          {event.staff_contact && (
            <div className="mt-5 inline-flex items-center gap-2 rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-2.5 text-base font-medium text-neutral-900">
              <Phone className="h-4 w-4 text-[#7a1228]" strokeWidth={1.75} />
              <span>{event.staff_contact}</span>
            </div>
          )}
        </div>
      </div>
    );
  }

  // 2. Success Screen + Minimal Feedback
  if (submittedResult) {
    return (
      <div className="mx-auto max-w-lg px-5 pt-10">
        <EventHeader event={event} />

        <div className="animate-scale-in mt-8 rounded-2xl border border-neutral-200/80 bg-white p-7 text-center shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#fdf2f4] text-[#7a1228]">
            <Check className="h-6 w-6" strokeWidth={2.25} />
          </div>
          <h2 className="mt-4 text-xl font-semibold tracking-tight text-neutral-950">
            บันทึกยอดเรียบร้อยแล้ว
          </h2>
          <p className="mt-1.5 text-sm text-neutral-500">
            ยอดผู้เข้าร่วมล่าสุดของ{" "}
            <span className="font-semibold text-neutral-900">
              {submittedResult.groupLabel}
            </span>
          </p>

          <div className="mt-5 rounded-xl bg-neutral-50 px-6 py-5">
            <p className="text-4xl font-semibold tabular-nums tracking-tight text-[#7a1228]">
              {submittedResult.resultingTotal.toLocaleString("th-TH")}{" "}
              <span className="text-lg font-normal text-neutral-500">คน</span>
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
            className="mt-6 flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-neutral-200 bg-white px-4 text-sm font-medium text-neutral-700 transition-all hover:border-neutral-300 hover:bg-neutral-50 active:scale-[0.98]"
          >
            <RotateCcw className="h-4 w-4" strokeWidth={1.75} />
            แจ้งยอดเพิ่ม หรือ แก้ไขอีกครั้ง
          </button>
        </div>

        {/* Minimal Feedback */}
        <div className="animate-fade-up mt-4 rounded-2xl border border-neutral-200/80 bg-white p-5">
          {feedbackSent ? (
            <p className="animate-fade-in text-center text-sm font-medium text-neutral-600">
              ขอบคุณสำหรับข้อเสนอแนะครับ
            </p>
          ) : (
            <form onSubmit={handleSubmitFeedbackForm} className="space-y-3">
              <p className="text-center text-sm font-medium text-neutral-600">
                หน้านี้ใช้งานง่ายไหมครับ?
              </p>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { key: "easy", label: "ง่ายมาก" },
                    { key: "ok", label: "พอใช้ได้" },
                    { key: "hard", label: "ยังงงอยู่" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    disabled={isPending}
                    onClick={() => handleSendFeedback(item.key)}
                    className={`h-10 rounded-lg border text-sm font-medium transition-all active:scale-[0.97] ${
                      feedbackRating === item.key
                        ? "border-[#7a1228] bg-[#fdf2f4] text-[#7a1228]"
                        : "border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {feedbackRating && (
                <div className="animate-fade-up flex gap-2 pt-1">
                  <input
                    value={feedbackComment}
                    onChange={(e) => setFeedbackComment(e.target.value)}
                    placeholder="ข้อเสนอแนะเพิ่มเติม (ไม่บังคับ)"
                    className="h-10 flex-1 rounded-lg border border-neutral-200 px-3 text-sm outline-none focus:border-[#7a1228]"
                  />
                  <button
                    type="submit"
                    disabled={isPending}
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-[#7a1228] px-4 text-sm font-medium text-white transition-colors hover:bg-[#610d1f] disabled:opacity-60"
                  >
                    {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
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
    <div className="mx-auto max-w-lg px-5 pt-8 sm:pt-12">
      <EventHeader event={event} />

      {error && (
        <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" strokeWidth={1.75} />
          <span>{error}</span>
        </div>
      )}

      {/* STEP 1: Select Group */}
      {!selectedGroup ? (
        <section
          key="step-1"
          className="animate-fade-up mt-8 rounded-2xl border border-neutral-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.02)] sm:p-6"
        >
          <p className="text-xs font-medium uppercase tracking-wider text-[#7a1228]">
            ขั้นตอนที่ 1 จาก 2
          </p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight text-neutral-950">
            เลือก{unit}ของท่าน
          </h2>

          {groups.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-neutral-200 p-6 text-center text-sm text-neutral-500">
              ยังไม่มีรายการ{unit}เปิดรับยอดในงานนี้ กรุณาติดต่อเจ้าหน้าที่
            </div>
          ) : (
            <>
              {isLargeList && (
                <div className="mt-4 flex gap-2">
                  <div className="relative flex-1">
                    <Search
                      className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400"
                      strokeWidth={1.75}
                    />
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
                      placeholder={`ค้นหา${unit}...`}
                      className="h-12 w-full rounded-xl border border-neutral-200 bg-neutral-50/50 pl-10 pr-4 text-base text-neutral-950 outline-none transition-colors focus:border-[#7a1228] focus:bg-white focus:ring-2 focus:ring-[#7a1228]/15"
                    />
                  </div>
                  {normalizedQuery && (
                    <button
                      type="button"
                      onClick={handleSearchQuickSelect}
                      className="h-12 rounded-xl bg-[#7a1228] px-4 text-sm font-medium text-white transition-colors hover:bg-[#610d1f]"
                    >
                      เลือก
                    </button>
                  )}
                </div>
              )}

              {isLargeList && !normalizedQuery && chunks.length > 1 && (
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {chunks.map((chunk, idx) => (
                    <button
                      key={chunk.label}
                      type="button"
                      onClick={() => setActiveChunkIdx(idx)}
                      className={`h-9 rounded-lg px-3 text-sm font-medium tabular-nums transition-colors ${
                        activeChunkIdx === idx
                          ? "bg-[#7a1228] text-white"
                          : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200/70 hover:text-neutral-950"
                      }`}
                    >
                      {chunk.label}
                    </button>
                  ))}
                </div>
              )}

              {displayedGroups.length === 0 ? (
                <p className="mt-5 rounded-xl bg-neutral-50 p-6 text-center text-sm text-neutral-500">
                  ไม่พบ{unit}ที่ตรงกับ &quot;{searchQuery}&quot;
                </p>
              ) : isLargeList ? (
                <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {displayedGroups.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => selectGroup(g)}
                      className="flex min-h-[56px] flex-col items-center justify-center rounded-xl border border-neutral-200 bg-white px-3 py-2 text-center transition-colors hover:border-[#7a1228] hover:bg-[#fdf2f4]/50"
                    >
                      <span className="text-base font-semibold text-neutral-900">
                        {g.label}
                      </span>
                      {g.current_headcount > 0 && (
                        <span className="mt-0.5 text-xs font-medium tabular-nums text-[#7a1228]">
                          {g.current_headcount} คน
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="mt-4 divide-y divide-neutral-100 overflow-hidden rounded-xl border border-neutral-200/80">
                  {displayedGroups.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => selectGroup(g)}
                      className="group flex min-h-[56px] w-full items-center justify-between gap-3 bg-white px-4 py-3 text-left transition-colors hover:bg-neutral-50"
                    >
                      <span className="text-base font-medium text-neutral-900 group-hover:text-[#7a1228]">
                        {g.label}
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-sm tabular-nums text-neutral-500">
                        {g.current_headcount > 0 ? (
                          <span className="font-semibold text-[#7a1228]">
                            {g.current_headcount} คน
                          </span>
                        ) : (
                          <span className="text-xs text-neutral-400">ยังไม่แจ้ง</span>
                        )}
                        <ChevronRight className="h-4 w-4 text-neutral-300 transition-transform group-hover:translate-x-0.5 group-hover:text-[#7a1228]" />
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </section>
      ) : (
        /* STEP 2: Single Unified Sheet for Headcount + Optional Details */
        <form
          key="step-2"
          onSubmit={handleSubmit}
          className="animate-fade-up mt-8 divide-y divide-neutral-100 overflow-hidden rounded-2xl border border-neutral-200/80 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.02)]"
        >
          {/* Selected Group Header */}
          <div className="flex items-center justify-between gap-3 p-5 sm:px-6">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-[#7a1228]">
                ขั้นตอนที่ 2 จาก 2
              </p>
              <div className="mt-1 flex items-baseline gap-2.5">
                <h2 className="text-xl font-semibold tracking-tight text-neutral-950">
                  {selectedGroup.label}
                </h2>
                <span className="text-sm tabular-nums text-neutral-500">
                  ปัจจุบัน {selectedGroup.current_headcount} คน
                </span>
              </div>
              {selectedGroup.latest_reporter_name && (
                <p className="mt-0.5 text-xs text-neutral-400">
                  อัปเดตล่าสุดโดย {selectedGroup.latest_reporter_name}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setSelectedGroupId(null);
                setLockedByParam(false);
              }}
              className="rounded-lg border border-neutral-200 px-3 py-1.5 text-xs font-medium text-neutral-600 transition-colors hover:border-neutral-300 hover:bg-neutral-50 hover:text-neutral-950"
            >
              {lockedByParam ? `เปลี่ยน${unit}` : `เลือก${unit}อื่น`}
            </button>
          </div>

          {/* Mode + Stepper */}
          <div className="space-y-5 p-5 sm:p-6">
            {/* Sleek Segmented Control */}
            <div className="grid grid-cols-2 rounded-xl bg-neutral-100 p-1">
              <button
                type="button"
                onClick={() => handleSwitchMode("add")}
                className={`rounded-lg py-2.5 text-sm font-medium transition-all ${
                  mode === "add"
                    ? "bg-white text-neutral-950 shadow-2xs"
                    : "text-neutral-500 hover:text-neutral-900"
                }`}
              >
                เพิ่มจำนวนคน
              </button>
              <button
                type="button"
                onClick={() => handleSwitchMode("set_total")}
                className={`rounded-lg py-2.5 text-sm font-medium transition-all ${
                  mode === "set_total"
                    ? "bg-white text-neutral-950 shadow-2xs"
                    : "text-neutral-500 hover:text-neutral-900"
                }`}
              >
                แก้ไขยอดรวมทั้ง{unit}
              </button>
            </div>

            <div>
              <label
                htmlFor="headcount-input"
                className="mb-2.5 block text-sm font-medium text-neutral-700"
              >
                {mode === "add"
                  ? "จำนวนคนที่จะเพิ่ม (เฉพาะตัวเองหรือกลุ่มเพื่อน)"
                  : `ยอดรวมใหม่ทั้งหมดของ ${selectedGroup.label}`}
              </label>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    setAmount((prev) =>
                      Math.max(mode === "add" ? 1 : 0, prev - 1)
                    )
                  }
                  aria-label="ลดจำนวน"
                  className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-neutral-200 bg-white text-neutral-700 transition-colors hover:bg-neutral-50 active:scale-95"
                >
                  <Minus className="h-5 w-5" strokeWidth={2} />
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
                  className="h-14 w-full rounded-xl border border-neutral-200 bg-white text-center text-3xl font-semibold tabular-nums text-neutral-950 outline-none transition-colors focus:border-[#7a1228] focus:ring-2 focus:ring-[#7a1228]/15"
                />

                <button
                  type="button"
                  onClick={() => setAmount((prev) => prev + 1)}
                  aria-label="เพิ่มจำนวน"
                  className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-[#7a1228]/25 bg-[#fdf2f4] text-[#7a1228] transition-colors hover:bg-[#7a1228] hover:text-white active:scale-95"
                >
                  <Plus className="h-5 w-5" strokeWidth={2} />
                </button>
              </div>

              <p className="mt-3 text-center text-sm text-neutral-500">
                หลังกดยืนยัน{" "}
                <span className="font-medium text-neutral-900">
                  {selectedGroup.label}
                </span>{" "}
                จะมียอดรวม{" "}
                <span className="font-semibold tabular-nums text-[#7a1228]">
                  {previewTotal.toLocaleString("th-TH")} คน
                </span>
              </p>
            </div>
          </div>

          {/* Optional Fields */}
          <div className="space-y-3.5 p-5 sm:p-6">
            <p className="text-xs font-medium uppercase tracking-wider text-neutral-400">
              ข้อมูลเพิ่มเติม (ไม่บังคับ)
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                value={reporterName}
                onChange={(e) => setReporterName(e.target.value)}
                placeholder="ชื่อผู้แจ้ง"
                className="h-11 w-full rounded-xl border border-neutral-200 bg-white px-3.5 text-sm text-neutral-950 outline-none transition-colors placeholder:text-neutral-400 focus:border-[#7a1228] focus:ring-2 focus:ring-[#7a1228]/15"
              />
              <input
                type="tel"
                inputMode="tel"
                value={reporterPhone}
                onChange={(e) => setReporterPhone(e.target.value)}
                placeholder="เบอร์โทรติดต่อกลับ"
                className="h-11 w-full rounded-xl border border-neutral-200 bg-white px-3.5 text-sm text-neutral-950 outline-none transition-colors placeholder:text-neutral-400 focus:border-[#7a1228] focus:ring-2 focus:ring-[#7a1228]/15"
              />
            </div>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="หมายเหตุถึงเจ้าหน้าที่ เช่น มีผู้สูงอายุใช้รถเข็น"
              className="h-11 w-full rounded-xl border border-neutral-200 bg-white px-3.5 text-sm text-neutral-950 outline-none transition-colors placeholder:text-neutral-400 focus:border-[#7a1228] focus:ring-2 focus:ring-[#7a1228]/15"
            />

            <button
              type="submit"
              disabled={isPending}
              className="mt-2 flex h-13 w-full items-center justify-center gap-2 rounded-xl bg-[#7a1228] px-5 text-base font-semibold text-white transition-colors hover:bg-[#610d1f] active:scale-[0.99] disabled:opacity-60"
            >
              {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              {isPending ? "กำลังบันทึกยอด..." : "ยืนยันการแจ้งยอด"}
            </button>
          </div>
        </form>
      )}

      {/* Quiet Footer Contact */}
      {event.staff_contact && (
        <footer className="mt-8 text-center text-xs text-neutral-400">
          <p>
            ไม่สะดวกแจ้งออนไลน์ ติดต่อเจ้าหน้าที่:{" "}
            <span className="font-medium text-neutral-600">{event.staff_contact}</span>
          </p>
        </footer>
      )}
    </div>
  );
}

function EventHeader({ event }: { event: EventRow }) {
  return (
    <header className="space-y-3">
      <div className="flex items-center gap-2 text-xs font-medium text-neutral-400">
        <span className="h-2 w-2 rounded-full bg-[#7a1228]" />
        <span>check-yod</span>
        <span>·</span>
        <span>ไม่ต้องล็อกอิน</span>
      </div>

      <h1 className="text-2xl font-semibold leading-snug tracking-[-0.02em] text-neutral-950 sm:text-[28px]">
        {event.title}
      </h1>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm text-neutral-500">
        <span className="inline-flex items-center gap-1.5">
          <CalendarDays className="h-4 w-4 text-neutral-400" strokeWidth={1.75} />
          {formatEventDate(event.event_date)}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <MapPin className="h-4 w-4 text-neutral-400" strokeWidth={1.75} />
          {event.venue}
        </span>
      </div>

      {event.description && (
        <p className="whitespace-pre-line pt-1 text-sm leading-relaxed text-neutral-600">
          {event.description}
        </p>
      )}
    </header>
  );
}
