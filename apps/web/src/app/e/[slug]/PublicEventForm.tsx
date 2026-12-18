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
} from "lucide-react";
import { calculateTables, formatEventDate } from "@nab-toh/core";
import type { EventRow } from "@nab-toh/db";
import {
  submitPublicFeedbackAction,
  submitPublicHeadcountAction,
} from "./actions";

export interface PublicGenerationInfo {
  generation_id: number;
  label: string;
  current_headcount: number;
  latest_reporter_name: string | null;
}

interface Props {
  event: EventRow;
  generations: PublicGenerationInfo[];
  initialGenId: number | null;
}

interface GenRange {
  label: string;
  start: number;
  end: number;
}

function buildRanges(gens: PublicGenerationInfo[]): GenRange[] {
  if (gens.length === 0) return [];
  const maxId = gens[gens.length - 1]?.generation_id ?? 65;
  const ranges: GenRange[] = [];
  for (let start = 1; start <= maxId; start += 10) {
    const end = Math.min(start + 9, maxId);
    ranges.push({ label: `รุ่น ${start}–${end}`, start, end });
  }
  return ranges;
}

export function PublicEventForm({ event, generations, initialGenId }: Props) {
  const genMap = useMemo(() => {
    const map = new Map<number, PublicGenerationInfo>();
    for (const g of generations) {
      map.set(g.generation_id, g);
    }
    return map;
  }, [generations]);

  const ranges = useMemo(() => buildRanges(generations), [generations]);

  const validInitialGen =
    initialGenId !== null && genMap.has(initialGenId) ? initialGenId : null;

  const [selectedGenId, setSelectedGenId] = useState<number | null>(validInitialGen);
  const [lockedByParam, setLockedByParam] = useState<boolean>(validInitialGen !== null);
  const [activeRangeStart, setActiveRangeStart] = useState<number>(1);
  const [typedGen, setTypedGen] = useState<string>("");

  const [mode, setMode] = useState<"add" | "set_total">("add");
  const [amount, setAmount] = useState<number>(1);
  const [note, setNote] = useState("");
  const [reporterName, setReporterName] = useState("");
  const [reporterPhone, setReporterPhone] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [submittedResult, setSubmittedResult] = useState<{
    generationId: number;
    resultingTotal: number;
    delta: number;
  } | null>(null);

  const [feedbackRating, setFeedbackRating] = useState<"easy" | "ok" | "hard" | null>(
    null
  );
  const [feedbackComment, setFeedbackComment] = useState("");
  const [feedbackSent, setFeedbackSent] = useState(false);

  const [isPending, startTransition] = useTransition();

  const selectedGen = selectedGenId !== null ? genMap.get(selectedGenId) ?? null : null;

  const currentCount = selectedGen?.current_headcount ?? 0;
  const previewTotal =
    mode === "add" ? currentCount + Math.max(0, amount) : Math.max(0, amount);
  const previewCalc = calculateTables(previewTotal, event.seats_per_table);

  function selectGeneration(id: number) {
    const found = genMap.get(id);
    if (!found) {
      setError(`ไม่พบ "รุ่น ${id}" ในระบบ กรุณาเลือกจากปุ่มด้านล่าง`);
      return;
    }
    setError(null);
    setSelectedGenId(id);
    setMode("add");
    setAmount(1);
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
    if (!selectedGen) return;

    setError(null);
    startTransition(async () => {
      const res = await submitPublicHeadcountAction({
        eventId: event.id,
        eventSlug: event.slug,
        generationId: selectedGen.generation_id,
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
          generationId: res.generationId ?? selectedGen.generation_id,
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
              : "หากต้องการเพิ่มหรือเปลี่ยนแปลงจำนวนผู้เข้าร่วม กรุณาติดต่อเจ้าหน้าที่สมาคมโดยตรง"}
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
              รุ่น {submittedResult.generationId}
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
  const activeRange =
    ranges.find((r) => r.start === activeRangeStart) ?? ranges[0];
  const gensInActiveRange = activeRange
    ? generations.filter(
        (g) => g.generation_id >= activeRange.start && g.generation_id <= activeRange.end
      )
    : [];

  return (
    <div className="mx-auto max-w-xl px-4 py-6 sm:py-8">
      <EventHeader event={event} />

      {error && (
        <div className="mt-5 flex items-start gap-3 rounded-2xl border-2 border-red-300 bg-red-50 p-4 text-lg font-medium text-red-900">
          <AlertCircle className="mt-0.5 h-6 w-6 shrink-0 text-red-600" />
          <span>{error}</span>
        </div>
      )}

      {/* STEP 1: Select Generation (if not selected yet) */}
      {!selectedGen ? (
        <section className="mt-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-2xl font-bold text-slate-900">
            1. ท่านเป็นศิษย์เก่ารุ่นไหนครับ?
          </h2>
          <p className="mt-1.5 text-lg text-slate-600">
            พิมพ์เลขรุ่น หรือกดเลือกช่วงรุ่นด้านล่างได้เลย
          </p>

          {/* Direct numeric input */}
          <div className="mt-5 flex gap-2.5">
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              value={typedGen}
              onChange={(e) => setTypedGen(e.target.value.replace(/[^0-9]/g, ""))}
              onKeyDown={(e) => {
                if (e.key === "Enter" && typedGen) {
                  e.preventDefault();
                  selectGeneration(Number(typedGen));
                }
              }}
              placeholder="พิมพ์เลขรุ่น เช่น 15"
              className="min-h-[56px] flex-1 rounded-2xl border-2 border-slate-300 px-4 text-xl font-bold text-slate-900 outline-none focus:border-emerald-600"
            />
            <button
              type="button"
              onClick={() => typedGen && selectGeneration(Number(typedGen))}
              className="min-h-[56px] rounded-2xl bg-emerald-600 px-6 text-xl font-bold text-white transition hover:bg-emerald-700"
            >
              ถัดไป
            </button>
          </div>

          {/* Range Tabs (1-10, 11-20, ...) */}
          <div className="mt-6">
            <p className="mb-2.5 text-base font-bold text-slate-700">
              หรือกดเลือกช่วงรุ่น:
            </p>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {ranges.map((r) => (
                <button
                  key={r.start}
                  type="button"
                  onClick={() => setActiveRangeStart(r.start)}
                  className={`min-h-[48px] rounded-xl border-2 px-2 py-2 text-base font-bold transition ${
                    activeRange?.start === r.start
                      ? "border-emerald-600 bg-emerald-600 text-white"
                      : "border-slate-200 bg-slate-50 text-slate-800 hover:border-emerald-400"
                  }`}
                >
                  {r.start}–{r.end}
                </button>
              ))}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              {gensInActiveRange.map((g) => (
                <button
                  key={g.generation_id}
                  type="button"
                  onClick={() => selectGeneration(g.generation_id)}
                  className="flex min-h-[56px] flex-col items-center justify-center rounded-2xl border-2 border-slate-200 bg-white px-3 py-2 text-center transition hover:border-emerald-600 hover:bg-emerald-50"
                >
                  <span className="text-xl font-bold text-slate-900">{g.label}</span>
                  {g.current_headcount > 0 && (
                    <span className="text-xs font-semibold text-emerald-700">
                      ({g.current_headcount} คน)
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        </section>
      ) : (
        /* STEP 2 & 3: Selected Generation -> Mode + Count + Confirm */
        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          {/* Selected Generation & Current Count Card */}
          <div className="rounded-3xl border-2 border-emerald-600 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <div>
                <span className="inline-flex rounded-full bg-emerald-100 px-3 py-1 text-base font-bold text-emerald-800">
                  {selectedGen.label}
                </span>
                <p className="mt-3 text-xl font-bold text-slate-900">
                  ปัจจุบันแจ้งไว้{" "}
                  <span className="text-2xl text-emerald-700">
                    {selectedGen.current_headcount} คน
                  </span>
                </p>
                {selectedGen.latest_reporter_name && (
                  <p className="mt-1 text-base text-slate-600">
                    (อัปเดตล่าสุดโดย {selectedGen.latest_reporter_name})
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  setSelectedGenId(null);
                  setLockedByParam(false);
                }}
                className="min-h-[48px] shrink-0 rounded-xl border-2 border-slate-300 px-4 py-2 text-base font-bold text-slate-700 hover:bg-slate-50"
              >
                {lockedByParam ? "เปลี่ยนรุ่น" : "เลือกรุ่นอื่น"}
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
                <p className="text-xl font-bold">✏️ แก้ไขยอดรวมทั้งรุ่น</p>
                <p className="mt-1 text-base text-slate-600">
                  สำหรับตัวแทนรุ่นที่รวมยอดมาแล้ว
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
                  : `ยอดรวมใหม่ทั้งหมดของ ${selectedGen.label}:`}
              </label>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setAmount((prev) => Math.max(mode === "add" ? 1 : 0, prev - 1))}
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
                    setAmount(Number.isFinite(val) && val >= 0 ? Math.floor(val) : 0);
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
                  <span className="font-bold text-slate-900">{selectedGen.label}</span>{" "}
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

      {/* Footer Contact for Seniors */}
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
