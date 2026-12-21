"use client";

import { useActionState, useState } from "react";
import { Mail, KeyRound, CheckCircle2, AlertCircle, ArrowLeft, Loader2 } from "lucide-react";
import {
  requestAdminLoginAction,
  verifyAdminOtpAction,
  type AuthActionState,
} from "./actions";

const initialState: AuthActionState = { status: "idle" };

export function LoginForm({ initialError }: { initialError?: string }) {
  const [requestState, requestAction, isRequesting] = useActionState(
    requestAdminLoginAction,
    initialState
  );
  const [verifyState, verifyAction, isVerifying] = useActionState(
    verifyAdminOtpAction,
    initialState
  );
  const [resetToEmail, setResetToEmail] = useState(false);

  const showOtpStep = requestState.status === "sent" && !resetToEmail;
  const activeEmail = requestState.email ?? verifyState.email ?? "";

  const errorBanner =
    (showOtpStep
      ? verifyState.status === "error" && verifyState.message
      : requestState.status === "error" && requestState.message) ||
    initialError ||
    null;

  return (
    <div className="w-full max-w-sm rounded-2xl border border-neutral-200/80 bg-white p-7 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
      <div className="mb-6">
        <div className="flex items-center gap-2 text-xs font-semibold text-neutral-500">
          <span className="h-2 w-2 rounded-full bg-[#7a1228]" />
          <span>check-yod · admin</span>
        </div>
        <h1 className="mt-3 text-xl font-semibold tracking-tight text-neutral-950">
          เข้าสู่ระบบจัดการงาน
        </h1>
        <p className="mt-1 text-sm text-neutral-500">
          ใช้อีเมลที่ได้รับสิทธิ์เพื่อรับลิงก์หรือรหัสยืนยัน
        </p>
      </div>

      {errorBanner && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <span>{errorBanner}</span>
        </div>
      )}

      {!showOtpStep ? (
        <form
          action={(fd) => {
            setResetToEmail(false);
            return requestAction(fd);
          }}
          className="space-y-4"
        >
          <div>
            <label
              htmlFor="email"
              className="mb-1.5 block text-xs font-medium text-neutral-700"
            >
              อีเมลเจ้าหน้าที่
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <input
                id="email"
                name="email"
                type="email"
                required
                autoComplete="email"
                placeholder="staff@example.com"
                className="h-10 w-full rounded-lg border border-neutral-200 pl-9 pr-3 text-sm text-neutral-950 outline-none transition-colors focus:border-[#7a1228] focus:ring-2 focus:ring-[#7a1228]/15"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isRequesting}
            className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#7a1228] px-4 text-sm font-medium text-white transition-all hover:bg-[#610d1f] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isRequesting && <Loader2 className="h-4 w-4 animate-spin" />}
            {isRequesting ? "กำลังส่งอีเมลยืนยัน..." : "ส่งลิงก์ / รหัสยืนยัน"}
          </button>
        </form>
      ) : (
        <div className="animate-fade-up space-y-4">
          <div className="flex items-start gap-2.5 rounded-xl border border-neutral-200 bg-neutral-50 p-3.5 text-xs text-neutral-700">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#7a1228]" />
            <div>
              <p className="font-semibold text-neutral-900">ส่งอีเมลยืนยันเรียบร้อยแล้ว</p>
              <p className="mt-0.5 text-neutral-500">{requestState.message}</p>
            </div>
          </div>

          <form action={verifyAction} className="space-y-3.5">
            <input type="hidden" name="email" value={activeEmail} />
            <div>
              <label
                htmlFor="token"
                className="mb-1.5 block text-xs font-medium text-neutral-700"
              >
                หรือกรอกรหัส 6 หลักจากอีเมล
              </label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                <input
                  id="token"
                  name="token"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={8}
                  placeholder="123456"
                  className="h-11 w-full rounded-lg border border-neutral-200 pl-9 pr-3 text-center text-base font-semibold tracking-widest tabular-nums text-neutral-950 outline-none transition-colors focus:border-[#7a1228] focus:ring-2 focus:ring-[#7a1228]/15"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isVerifying}
              className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#7a1228] px-4 text-sm font-medium text-white transition-all hover:bg-[#610d1f] active:scale-[0.98] disabled:opacity-60"
            >
              {isVerifying && <Loader2 className="h-4 w-4 animate-spin" />}
              {isVerifying ? "กำลังยืนยัน..." : "ยืนยันรหัสเข้าสู่ระบบ"}
            </button>

            <button
              type="button"
              onClick={() => setResetToEmail(true)}
              className="flex w-full items-center justify-center gap-1.5 py-1.5 text-xs font-medium text-neutral-500 hover:text-neutral-900"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              ใช้อีเมลอื่น
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
