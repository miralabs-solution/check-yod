"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  Plus,
  Calendar,
  MapPin,
  Users,
  ExternalLink,
  Power,
  Pencil,
  Loader2,
  Phone,
  Link2,
  FileText,
} from "lucide-react";
import { formatEventDate } from "@nab-toh/core";
import type { EventRow } from "@nab-toh/db";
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

interface EventFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingEvent: EventRow | null;
}

function EventFormDialog({ open, onOpenChange, editingEvent }: EventFormDialogProps) {
  const [title, setTitle] = useState(editingEvent?.title ?? "");
  const [venue, setVenue] = useState(editingEvent?.venue ?? "");
  const [eventDate, setEventDate] = useState(editingEvent?.event_date ?? "");
  const [description, setDescription] = useState(editingEvent?.description ?? "");
  const [seatsPerTable, setSeatsPerTable] = useState(
    editingEvent ? String(editingEvent.seats_per_table) : ""
  );
  const [slug, setSlug] = useState(editingEvent?.slug ?? "");
  const [staffContact, setStaffContact] = useState(editingEvent?.staff_contact ?? "");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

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

    const formData = new FormData();
    if (editingEvent) {
      formData.set("id", editingEvent.id);
    }
    formData.set("title", title.trim());
    formData.set("event_date", eventDate.trim());
    formData.set("venue", venue.trim());
    formData.set("description", description.trim());
    formData.set("seats_per_table", seatsPerTable.trim());
    formData.set("slug", slug.trim().toLowerCase());
    formData.set("staff_contact", staffContact.trim());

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
          : "สร้างงานใหม่และเปิดรับยอดเรียบร้อยแล้ว"
      );
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !isPending && onOpenChange(next)}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {editingEvent ? "แก้ไขข้อมูลงาน" : "สร้างงานใหม่"}
          </DialogTitle>
          <DialogDescription>
            กรอกข้อมูลหลักที่มีเครื่องหมาย <span className="font-semibold text-red-500">*</span> ส่วนข้อมูลเพิ่มเติมสามารถปล่อยว่างหรือมาแก้ไขทีหลังได้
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
                ชื่องาน <span className="text-red-500">*</span>
              </Label>
              <Input
                id="event-title"
                required
                disabled={isPending}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="เช่น งานคืนสู่เหย้าสมาคมศิษย์เก่า 2569"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="event-date-picker">
                  วัน-เวลาจัดงาน <span className="text-red-500">*</span>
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
                  สถานที่จัดงาน <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="event-venue"
                  required
                  disabled={isPending}
                  value={venue}
                  onChange={(e) => setVenue(e.target.value)}
                  placeholder="เช่น หอประชุมใหญ่สมาคมศิษย์เก่า"
                />
              </div>
            </div>
          </div>

          {/* Optional Fields */}
          <div className="space-y-4 border-t border-slate-100 pt-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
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
                placeholder="เช่น กำหนดการ การแต่งกาย ที่จอดรถ หรือหมายเหตุเพิ่มเติมสำหรับศิษย์เก่า"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="event-seats">จำนวนคนต่อโต๊ะ</Label>
                <Input
                  id="event-seats"
                  type="number"
                  min={1}
                  max={50}
                  disabled={isPending}
                  value={seatsPerTable}
                  onChange={(e) => setSeatsPerTable(e.target.value)}
                  placeholder="ค่าเริ่มต้น 10 คน/โต๊ะ"
                />
              </div>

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
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="event-contact">เบอร์โทร / LINE เจ้าหน้าที่</Label>
              <Input
                id="event-contact"
                disabled={isPending}
                value={staffContact}
                onChange={(e) => setStaffContact(e.target.value)}
                placeholder="เช่น 081-234-5678 (คุณนิด) หรือ LINE: @alumni"
              />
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

export function EventsManager({ events }: { events: EventRow[] }) {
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
          <h1 className="text-2xl font-bold text-slate-900">จัดการงานสมาคม</h1>
          <p className="mt-1 text-sm text-slate-600">
            สร้างงานใหม่ เปิด/ปิดรับยอดออนไลน์ หรือเข้าไปดูแดชบอร์ดสรุปโต๊ะของแต่ละงาน
          </p>
        </div>

        <Button onClick={openCreateDialog}>
          <Plus className="h-4 w-4" />
          สร้างงานใหม่
        </Button>
      </div>

      {/* Key resets form state cleanly whenever switching between create / edit */}
      <EventFormDialog
        key={editingEvent ? editingEvent.id : dialogOpen ? "create-open" : "create-closed"}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        editingEvent={editingEvent}
      />

      {events.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
              <Calendar className="h-6 w-6" />
            </div>
            <h2 className="mt-4 text-base font-bold text-slate-900">
              ยังไม่มีงานในระบบ
            </h2>
            <p className="mt-1 max-w-sm text-sm text-slate-500">
              เริ่มสร้างงานแรกของสมาคมเพื่อรับแจ้งยอดแต่ละรุ่นและคำนวณโต๊ะอัตโนมัติ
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
                className="flex flex-col justify-between transition hover:border-slate-300"
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Badge variant={isOpen ? "default" : "warning"}>
                        {isOpen ? "● เปิดรับยอด" : "● ปิดรับยอดแล้ว"}
                      </Badge>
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
                      <Pencil className="h-4 w-4 text-slate-500" />
                    </Button>
                  </div>
                </CardHeader>

                <CardContent className="space-y-2 text-sm text-slate-600">
                  <p className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 shrink-0 text-emerald-600" />
                    <span>{formatEventDate(event.event_date)}</span>
                  </p>
                  <p className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
                    <span>{event.venue}</span>
                  </p>
                  <p className="flex items-center gap-2">
                    <Users className="h-4 w-4 shrink-0 text-slate-400" />
                    <span>โต๊ะละ {event.seats_per_table} คน</span>
                  </p>
                  {event.staff_contact && (
                    <p className="flex items-center gap-2">
                      <Phone className="h-4 w-4 shrink-0 text-slate-400" />
                      <span>ติดต่อ: {event.staff_contact}</span>
                    </p>
                  )}
                  {event.description && (
                    <p className="flex items-start gap-2 pt-1 text-xs text-slate-500">
                      <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <span className="line-clamp-2 whitespace-pre-line">
                        {event.description}
                      </span>
                    </p>
                  )}
                </CardContent>

                <CardFooter className="flex-wrap">
                  <Button asChild variant="default" className="flex-1 bg-slate-900 hover:bg-slate-800">
                    <Link href={`/admin/events/${event.id}`}>
                      เปิดแดชบอร์ดสรุปยอด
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
