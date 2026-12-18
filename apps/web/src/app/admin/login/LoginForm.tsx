"use client";

import { useActionState, useState } from "react";
import { Mail, KeyRound, CheckCircle2, AlertCircle, ArrowLeft } from "lucide-react";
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
    (showOtpStep ? verifyState.status === "error" && verifyState.message : requestState.status === "error" && requestState.message) ||
    initialError ||
    null;

  return (
    <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
      <div className="mb-6">
        <span className="inline-flex items-center rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
          สำหรับเจ้าหน้าที่สมาคม
        </span>
        <h1 className="mt-3 text-2xl font-bold text-slate-900">เข้าสู่ระบบจัดการงาน</h1>
        <p className="mt-1.5 text-sm text-slate-600">
          ใช้อีเมลที่ได้รับการ Onboard แล้วเพื่อรับลิงก์หรือรหัสยืนยันเข้าสู่ระบบ
        </p>
      </div>

      {errorBanner && (
        <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800">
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
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              อีเมลเจ้าหน้าที่
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="email"
                name="email"
                type="email"
                required
                autoComplete="email"
                placeholder="staff@alumni.or.th"
                className="w-full rounded-xl border border-slate-300 py-3 pl-10 pr-4 text-base text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isRequesting}
            className="flex min-h-[48px] w-full items-center justify-center rounded-xl bg-emerald-600 px-4 py-3 text-base font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isRequesting ? "กำลังตรวจสอบสิทธิ์และส่งอีเมล..." : "ส่งลิงก์ / รหัสยืนยันเข้าสู่ระบบ"}
          </button>
        </form>
      ) : (
        <div className="space-y-5">
          <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            <div>
              <p className="font-semibold">ส่งอีเมลยืนยันเรียบร้อยแล้ว</p>
              <p className="mt-0.5 text-emerald-800">{requestState.message}</p>
            </div>
          </div>

          <form action={verifyAction} className="space-y-4">
            <input type="hidden" name="email" value={activeEmail} />
            <div>
              <label
                htmlFor="token"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                หรือกรอกรหัส 6 หลักจากอีเมล
              </label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="token"
                  name="token"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={8}
                  placeholder="123456"
                  className="w-full rounded-xl border border-slate-300 py-3 pl-10 pr-4 text-center text-lg font-semibold tracking-widest text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isVerifying}
              className="flex min-h-[48px] w-full items-center justify-center rounded-xl bg-emerald-600 px-4 py-3 text-base font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isVerifying ? "กำลังยืนยัน..." : "ยืนยันรหัสเข้าสู่ระบบ"}
            </button>
          </form>

          <button
            type="button"
            onClick={() => setResetToEmail(true)}
            className="flex w-full items-center justify-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
            เปลี่ยนอีเมล / ส่งใหม่อีกครั้ง
          </button>
        </div>
      )}
    </div>
  );
}
