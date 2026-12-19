"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  Plus,
  Calendar,
  MapPin,
  ExternalLink,
  Power,
  Pencil,
  Loader2,
  Phone,
  Link2,
  FileText,
  Layers,
} from "lucide-react";
import { formatEventDate } from "@check-yod/core";
import type { EventRow } from "@check-yod/db";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { DateTimePicker } from "@/components/ui/date-time-picker";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  createEventAction,
  toggleEventStatusAction,
  updateEventAction,
} from "../actions";

export interface TemplateOption {
  id: string;
  name: string;
  unit_label: string;
  itemCount: number;
}

const UNIT_PRESETS = ["รุ่น", "แผนก", "สาย", "กลุ่ม", "โซน"];

interface EventFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingEvent: EventRow | null;
  templates: TemplateOption[];
}

function EventFormDialog({
  open,
  onOpenChange,
  editingEvent,
  templates,
}: EventFormDialogProps) {
  const defaultTemplate = templates[0] ?? null;

  const [title, setTitle] = useState(editingEvent?.title ?? "");
  const [venue, setVenue] = useState(editingEvent?.venue ?? "");
  const [eventDate, setEventDate] = useState(editingEvent?.event_date ?? "");
  const [description, setDescription] = useState(editingEvent?.description ?? "");
  const [slug, setSlug] = useState(editingEvent?.slug ?? "");
  const [staffContact, setStaffContact] = useState(editingEvent?.staff_contact ?? "");

  // Group configuration
  const [groupSourceMode, setGroupSourceMode] = useState<"template" | "custom">(
    defaultTemplate ? "template" : "custom"
  );
  const [templateId, setTemplateId] = useState(defaultTemplate?.id ?? "");
  const [groupUnitLabel, setGroupUnitLabel] = useState(
    editingEvent?.group_unit_label ?? defaultTemplate?.unit_label ?? "กลุ่ม"
  );
  const [customGroupsText, setCustomGroupsText] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleTemplateChange(nextId: string) {
    setTemplateId(nextId);
    const tpl = templates.find((t) => t.id === nextId);
    if (tpl) {
      setGroupUnitLabel(tpl.unit_label);
    }
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (!title.trim()) {
      setError("กรุณาระบุชื่องาน");
      return;
    }
    if (!eventDate.trim()) {
      setError("กรุณาเลือกวัน-เวลาจัดงาน");
      return;
    }
    if (!venue.trim()) {
      setError("กรุณาระบุสถานที่จัดงาน");
      return;
    }

    if (!editingEvent && groupSourceMode === "custom") {
      const lines = customGroupsText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length === 0) {
        setError("กรุณาระบุรายชื่อกลุ่มอย่างน้อย 1 บรรทัด หรือเลือกใช้ชุดกลุ่มกลาง");
        return;
      }
    }

    const formData = new FormData();
    if (editingEvent) {
      formData.set("id", editingEvent.id);
    } else {
      formData.set("group_source_mode", groupSourceMode);
      formData.set("template_id", templateId);
      formData.set("custom_groups_text", customGroupsText);
    }
    formData.set("title", title.trim());
    formData.set("event_date", eventDate.trim());
    formData.set("venue", venue.trim());
    formData.set("description", description.trim());
    formData.set("slug", slug.trim().toLowerCase());
    formData.set("staff_contact", staffContact.trim());
    formData.set("group_unit_label", groupUnitLabel.trim() || "กลุ่ม");

    startTransition(async () => {
      const res = editingEvent
        ? await updateEventAction(formData)
        : await createEventAction(formData);

      if (!res.ok) {
        const msg = res.error ?? "บันทึกข้อมูลไม่สำเร็จ";
        setError(msg);
        toast.error(msg);
        return;
      }

      toast.success(
        editingEvent
          ? "บันทึกการแก้ไขงานเรียบร้อยแล้ว"
          : "สร้างงานใหม่และคัดลอกชุดกลุ่มเรียบร้อยแล้ว"
      );
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !isPending && onOpenChange(next)}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {editingEvent ? "แก้ไขข้อมูลงาน" : "สร้างงานใหม่"}
          </DialogTitle>
          <DialogDescription>
            กรอกข้อมูลหลักที่มีเครื่องหมาย <span className="font-semibold text-red-600">*</span> และเลือกชุดกลุ่มสำหรับเช็กยอดผู้เข้าร่วมงาน
          </DialogDescription>
        </DialogHeader>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Required Fields */}
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="event-title">
                ชื่องาน <span className="text-red-600">*</span>
              </Label>
              <Input
                id="event-title"
                required
                disabled={isPending}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="เช่น งานคืนสู่เหย้า 2569 หรือ งานเลี้ยงปีใหม่บริษัท"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="event-date-picker">
                  วัน-เวลาจัดงาน <span className="text-red-600">*</span>
                </Label>
                <DateTimePicker
                  id="event-date-picker"
                  value={eventDate}
                  onChange={setEventDate}
                  disabled={isPending}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="event-venue">
                  สถานที่จัดงาน <span className="text-red-600">*</span>
                </Label>
                <Input
                  id="event-venue"
                  required
                  disabled={isPending}
                  value={venue}
                  onChange={(e) => setVenue(e.target.value)}
                  placeholder="เช่น หอประชุมใหญ่ หรือ ห้องบอลรูมโรงแรม"
                />
              </div>
            </div>
          </div>

          {/* Group Configuration Section */}
          <div className="space-y-3.5 rounded-2xl border border-rose-200 bg-rose-50/40 p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-sm font-bold text-[#800020]">
                <Layers className="h-4 w-4 text-[#800020]" />
                ตั้งค่ากลุ่มสำหรับงานนี้
              </p>
              {!editingEvent && (
                <span className="text-xs text-stone-500">ปรับเพิ่ม/ซ่อนในแดชบอร์ดทีหลังได้</span>
              )}
            </div>

            {!editingEvent && (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={isPending || templates.length === 0}
                    onClick={() => setGroupSourceMode("template")}
                    className={`rounded-xl border p-2.5 text-left text-xs transition ${
                      groupSourceMode === "template"
                        ? "border-[#800020] bg-white font-semibold text-[#800020] shadow-xs"
                        : "border-stone-200 bg-white/70 text-stone-600 hover:bg-white disabled:opacity-50"
                    }`}
                  >
                    <div className="font-bold">ใช้ชุดกลุ่มกลาง</div>
                    <div className="mt-0.5 text-[11px] text-stone-500">
                      คัดลอกจาก Template ที่ตั้งไว้
                    </div>
                  </button>

                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => setGroupSourceMode("custom")}
                    className={`rounded-xl border p-2.5 text-left text-xs transition ${
                      groupSourceMode === "custom"
                        ? "border-[#800020] bg-white font-semibold text-[#800020] shadow-xs"
                        : "border-stone-200 bg-white/70 text-stone-600 hover:bg-white"
                    }`}
                  >
                    <div className="font-bold">กำหนดกลุ่มเองทันที</div>
                    <div className="mt-0.5 text-[11px] text-stone-500">
                      พิมพ์รายชื่อกลุ่มเฉพาะงานนี้
                    </div>
                  </button>
                </div>

                {groupSourceMode === "template" && templates.length > 0 ? (
                  <div className="space-y-1.5">
                    <Label htmlFor="event-template">เลือกชุดกลุ่มกลาง</Label>
                    <select
                      id="event-template"
                      disabled={isPending}
                      value={templateId}
                      onChange={(e) => handleTemplateChange(e.target.value)}
                      className="flex h-10 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#800020]"
                    >
                      {templates.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name} ({t.itemCount} {t.unit_label})
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <Label htmlFor="event-custom-groups">
                      รายชื่อกลุ่ม (พิมพ์บรรทัดละ 1 กลุ่ม)
                    </Label>
                    <Textarea
                      id="event-custom-groups"
                      disabled={isPending}
                      value={customGroupsText}
                      onChange={(e) => setCustomGroupsText(e.target.value)}
                      rows={4}
                      className="bg-white"
                      placeholder={"ฝ่ายขาย (Sales)\nวิศวกรรม (Engineering)\nการตลาด (Marketing)\nแขก VIP"}
                    />
                  </div>
                )}
              </>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="event-unit-label">คำเรียกหน่วยกลุ่ม (แสดงในฟอร์มและ LINE)</Label>
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  id="event-unit-label"
                  disabled={isPending}
                  value={groupUnitLabel}
                  onChange={(e) => setGroupUnitLabel(e.target.value)}
                  placeholder="เช่น รุ่น, แผนก, กลุ่ม"
                  className="w-36 bg-white font-semibold"
                />
                {UNIT_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setGroupUnitLabel(preset)}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                      groupUnitLabel === preset
                        ? "border-[#800020] bg-[#800020] text-white"
                        : "border-stone-200 bg-white text-stone-600 hover:border-stone-300"
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Optional Fields */}
          <div className="space-y-4 border-t border-stone-100 pt-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-stone-400">
              ข้อมูลเพิ่มเติม (ไม่บังคับ)
            </p>

            <div className="space-y-1.5">
              <Label htmlFor="event-description">รายละเอียดงาน</Label>
              <Textarea
                id="event-description"
                disabled={isPending}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                placeholder="เช่น กำหนดการ การแต่งกาย ที่จอดรถ หรือหมายเหตุเพิ่มเติม"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="event-slug">ลิงก์งาน (Slug)</Label>
                <Input
                  id="event-slug"
                  disabled={isPending}
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  placeholder="ปล่อยว่างเพื่อสร้างอัตโนมัติ"
                  className="font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="event-contact">เบอร์โทร / LINE เจ้าหน้าที่</Label>
                <Input
                  id="event-contact"
                  disabled={isPending}
                  value={staffContact}
                  onChange={(e) => setStaffContact(e.target.value)}
                  placeholder="เช่น 081-234-5678 (คุณนิด)"
                />
              </div>
            </div>
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => onOpenChange(false)}
            >
              ยกเลิก
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              {isPending
                ? "กำลังบันทึก..."
                : editingEvent
                  ? "บันทึกการแก้ไข"
                  : "สร้างงานและเปิดรับยอด"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function EventsManager({
  events,
  templates,
}: {
  events: EventRow[];
  templates: TemplateOption[];
}) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventRow | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [isToggling, startToggleTransition] = useTransition();

  function openCreateDialog() {
    setEditingEvent(null);
    setDialogOpen(true);
  }

  function openEditDialog(event: EventRow) {
    setEditingEvent(event);
    setDialogOpen(true);
  }

  function handleToggleStatus(event: EventRow) {
    const nextStatus = event.status === "open" ? "closed" : "open";
    setTogglingId(event.id);
    startToggleTransition(async () => {
      const res = await toggleEventStatusAction(event.id, nextStatus);
      setTogglingId(null);
      if (!res.ok) {
        toast.error(res.error ?? "เปลี่ยนสถานะไม่สำเร็จ");
      } else {
        toast.success(
          nextStatus === "open"
            ? `เปิดรับยอด "${event.title}" แล้ว`
            : `ปิดรับยอด "${event.title}" แล้ว`
        );
      }
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">จัดการงาน</h1>
          <p className="mt-1 text-sm text-stone-600">
            สร้างงานใหม่พร้อมชุดกลุ่ม เปิด/ปิดรับแจ้งยอด หรือเข้าไปดูแดชบอร์ดเช็กจำนวนผู้เข้าร่วมของแต่ละงาน
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button asChild variant="outline">
            <Link href="/admin/groups">
              <Layers className="h-4 w-4" />
              จัดการชุดกลุ่มกลาง
            </Link>
          </Button>
          <Button onClick={openCreateDialog}>
            <Plus className="h-4 w-4" />
            สร้างงานใหม่
          </Button>
        </div>
      </div>

      {/* Key resets form state cleanly whenever switching between create / edit */}
      <EventFormDialog
        key={editingEvent ? editingEvent.id : dialogOpen ? "create-open" : "create-closed"}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        editingEvent={editingEvent}
        templates={templates}
      />

      {events.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-[#800020]">
              <Calendar className="h-6 w-6" />
            </div>
            <h2 className="mt-4 text-base font-bold text-stone-900">
              ยังไม่มีงานในระบบ
            </h2>
            <p className="mt-1 max-w-sm text-sm text-stone-500">
              เริ่มสร้างงานแรกเพื่อเปิดรับแจ้งยอดจำนวนผู้เข้าร่วมของแต่ละกลุ่ม
            </p>
            <Button onClick={openCreateDialog} className="mt-5">
              <Plus className="h-4 w-4" />
              สร้างงานใหม่
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {events.map((event) => {
            const isOpen = event.status === "open";
            const isRowToggling = isToggling && togglingId === event.id;

            return (
              <Card
                key={event.id}
                className="flex flex-col justify-between transition hover:border-rose-200"
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant={isOpen ? "success" : "warning"}>
                          {isOpen ? "● เปิดรับยอด" : "● ปิดรับยอดแล้ว"}
                        </Badge>
                        <Badge variant="gold">
                          หน่วย: {event.group_unit_label || "กลุ่ม"}
                        </Badge>
                      </div>
                      <CardTitle className="mt-2.5 truncate">{event.title}</CardTitle>
                      <CardDescription className="mt-1 flex items-center gap-1 font-mono text-xs">
                        <Link2 className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">/e/{event.slug}</span>
                      </CardDescription>
                    </div>

                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => openEditDialog(event)}
                      title="แก้ไขข้อมูลงาน"
                    >
                      <Pencil className="h-4 w-4 text-stone-500" />
                    </Button>
                  </div>
                </CardHeader>

                <CardContent className="space-y-2 text-sm text-stone-600">
                  <p className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 shrink-0 text-[#800020]" />
                    <span>{formatEventDate(event.event_date)}</span>
                  </p>
                  <p className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 shrink-0 text-amber-600" />
                    <span>{event.venue}</span>
                  </p>
                  {event.staff_contact && (
                    <p className="flex items-center gap-2">
                      <Phone className="h-4 w-4 shrink-0 text-stone-400" />
                      <span>ติดต่อ: {event.staff_contact}</span>
                    </p>
                  )}
                  {event.description && (
                    <p className="flex items-start gap-2 pt-1 text-xs text-stone-500">
                      <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-stone-400" />
                      <span className="line-clamp-2 whitespace-pre-line">
                        {event.description}
                      </span>
                    </p>
                  )}
                </CardContent>

                <CardFooter className="flex-wrap">
                  <Button asChild variant="default" className="flex-1">
                    <Link href={`/admin/events/${event.id}`}>
                      เปิดแดชบอร์ดเช็กยอด
                    </Link>
                  </Button>

                  <Button asChild variant="outline" size="default">
                    <Link href={`/e/${event.slug}`} target="_blank">
                      <ExternalLink className="h-4 w-4" />
                      ฟอร์ม
                    </Link>
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    disabled={isRowToggling}
                    onClick={() => handleToggleStatus(event)}
                    className={
                      isOpen
                        ? "border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100 hover:text-amber-950"
                        : "border-emerald-200 bg-emerald-50 text-emerald-900 hover:bg-emerald-100 hover:text-emerald-950"
                    }
                  >
                    {isRowToggling ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Power className="h-4 w-4" />
                    )}
                    {isOpen ? "ปิดรับยอด" : "เปิดรับยอด"}
                  </Button>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
