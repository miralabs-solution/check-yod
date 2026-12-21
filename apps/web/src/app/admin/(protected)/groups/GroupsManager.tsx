"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  Layers,
  Plus,
  Trash2,
  Pencil,
  Save,
  X,
  Zap,
  Loader2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
  addGroupTemplateItemAction,
  bulkGenerateTemplateItemsAction,
  createGroupTemplateAction,
  deleteGroupTemplateAction,
  deleteGroupTemplateItemAction,
  updateGroupTemplateAction,
  updateGroupTemplateItemAction,
} from "../actions";
import type { GroupTemplateWithItems } from "./page";

const UNIT_PRESETS = ["รุ่น", "แผนก", "สาย", "กลุ่ม", "โซน"];

interface TemplateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editing: GroupTemplateWithItems | null;
  onCreated?: (id: string) => void;
}

function TemplateFormDialog({
  open,
  onOpenChange,
  editing,
  onCreated,
}: TemplateDialogProps) {
  const [name, setName] = useState(editing?.name ?? "");
  const [unitLabel, setUnitLabel] = useState(editing?.unit_label ?? "กลุ่ม");
  const [description, setDescription] = useState(editing?.description ?? "");
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("กรุณาระบุชื่อชุดกลุ่ม");
      return;
    }

    const formData = new FormData();
    if (editing) formData.set("id", editing.id);
    formData.set("name", name.trim());
    formData.set("unit_label", unitLabel.trim() || "กลุ่ม");
    formData.set("description", description.trim());

    startTransition(async () => {
      const res = editing
        ? await updateGroupTemplateAction(formData)
        : await createGroupTemplateAction(formData);

      if (!res.ok) {
        toast.error(res.error ?? "บันทึกชุดกลุ่มไม่สำเร็จ");
        return;
      }

      toast.success(editing ? "แก้ไขชุดกลุ่มเรียบร้อยแล้ว" : "สร้างชุดกลุ่มใหม่เรียบร้อยแล้ว");
      if (!editing && "data" in res && res.data?.id && onCreated) {
        onCreated(res.data.id);
      }
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !isPending && onOpenChange(next)}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{editing ? "แก้ไขชุดกลุ่มกลาง" : "สร้างชุดกลุ่มกลางใหม่"}</DialogTitle>
          <DialogDescription>
            ชุดกลุ่มกลางสามารถนำไปคัดลอกใช้ซ้ำได้กับหลายงาน และปรับเพิ่ม/ลดเฉพาะแต่ละงานได้อิสระ
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="tpl-name">
              ชื่อชุดกลุ่ม <span className="text-red-500">*</span>
            </Label>
            <Input
              id="tpl-name"
              required
              disabled={isPending}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="เช่น ศิษย์เก่า รุ่น 1–65 หรือ แผนกในบริษัท"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="tpl-unit">คำเรียกหน่วยกลุ่ม (ใช้ในฟอร์มและข้อความ LINE)</Label>
            <Input
              id="tpl-unit"
              disabled={isPending}
              value={unitLabel}
              onChange={(e) => setUnitLabel(e.target.value)}
              placeholder="เช่น รุ่น, แผนก, สาย, กลุ่ม"
            />
            <div className="flex flex-wrap gap-1.5 pt-1">
              {UNIT_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setUnitLabel(preset)}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                    unitLabel === preset
                      ? "border-[#7a1228] bg-rose-50 text-[#7a1228]"
                      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="tpl-desc">คำอธิบาย (ไม่บังคับ)</Label>
            <Textarea
              id="tpl-desc"
              disabled={isPending}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              placeholder="เช่น ชุดมาตรฐานสำหรับงานเลี้ยงปีใหม่บริษัท"
            />
          </div>

          <DialogFooter>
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
              {editing ? "บันทึกการแก้ไข" : "สร้างชุดกลุ่ม"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function GroupsManager({ templates }: { templates: GroupTemplateWithItems[] }) {
  const [selectedId, setSelectedId] = useState<string>(templates[0]?.id ?? "");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingTpl, setEditingTpl] = useState<GroupTemplateWithItems | null>(null);

  // Single item add
  const [newLabel, setNewLabel] = useState("");
  const [newRepName, setNewRepName] = useState("");
  const [newRepContact, setNewRepContact] = useState("");

  // Bulk generate
  const [bulkPrefix, setBulkPrefix] = useState("รุ่น ");
  const [bulkStart, setBulkStart] = useState("1");
  const [bulkEnd, setBulkEnd] = useState("20");

  // Inline item edit
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editItemLabel, setEditItemLabel] = useState("");
  const [editItemRepName, setEditItemRepName] = useState("");
  const [editItemRepContact, setEditItemRepContact] = useState("");

  const [isPending, startTransition] = useTransition();

  const activeTemplate =
    templates.find((t) => t.id === selectedId) ?? templates[0] ?? null;

  function openCreate() {
    setEditingTpl(null);
    setDialogOpen(true);
  }

  function openEdit(tpl: GroupTemplateWithItems) {
    setEditingTpl(tpl);
    setDialogOpen(true);
  }

  function handleDeleteTemplate(tpl: GroupTemplateWithItems) {
    if (!window.confirm(`ต้องการลบชุดกลุ่ม "${tpl.name}" ใช่หรือไม่? (ไม่กระทบงานที่สร้างไปแล้ว)`)) {
      return;
    }
    startTransition(async () => {
      const res = await deleteGroupTemplateAction(tpl.id);
      if (!res.ok) {
        toast.error(res.error ?? "ลบชุดกลุ่มไม่สำเร็จ");
      } else {
        toast.success(`ลบชุดกลุ่ม "${tpl.name}" แล้ว`);
        if (selectedId === tpl.id) {
          const next = templates.find((t) => t.id !== tpl.id);
          setSelectedId(next?.id ?? "");
        }
      }
    });
  }

  function handleAddItem(e: React.FormEvent) {
    e.preventDefault();
    if (!activeTemplate || !newLabel.trim()) return;

    startTransition(async () => {
      const res = await addGroupTemplateItemAction({
        templateId: activeTemplate.id,
        label: newLabel.trim(),
        repName: newRepName.trim() || undefined,
        repContact: newRepContact.trim() || undefined,
      });

      if (!res.ok) {
        toast.error(res.error ?? "เพิ่มรายการไม่สำเร็จ");
      } else {
        toast.success(`เพิ่ม "${newLabel.trim()}" เรียบร้อยแล้ว`);
        setNewLabel("");
        setNewRepName("");
        setNewRepContact("");
      }
    });
  }

  function handleBulkGenerate(e: React.FormEvent) {
    e.preventDefault();
    if (!activeTemplate) return;

    startTransition(async () => {
      const res = await bulkGenerateTemplateItemsAction({
        templateId: activeTemplate.id,
        prefix: bulkPrefix,
        start: Number(bulkStart),
        end: Number(bulkEnd),
      });

      if (!res.ok) {
        toast.error(res.error ?? "สร้างรายการอัตโนมัติไม่สำเร็จ");
      } else {
        toast.success(`สร้างอัตโนมัติ ${res.data?.added ?? 0} รายการเรียบร้อยแล้ว`);
      }
    });
  }

  function handleSaveItemEdit(itemId: string) {
    startTransition(async () => {
      const res = await updateGroupTemplateItemAction({
        id: itemId,
        label: editItemLabel,
        repName: editItemRepName,
        repContact: editItemRepContact,
      });
      if (!res.ok) {
        toast.error(res.error ?? "แก้ไขรายการไม่สำเร็จ");
      } else {
        toast.success("บันทึกการแก้ไขรายการแล้ว");
        setEditingItemId(null);
      }
    });
  }

  function handleDeleteItem(itemId: string, label: string) {
    startTransition(async () => {
      const res = await deleteGroupTemplateItemAction(itemId);
      if (!res.ok) {
        toast.error(res.error ?? "ลบรายการไม่สำเร็จ");
      } else {
        toast.success(`ลบ "${label}" แล้ว`);
      }
    });
  }

  return (
    <div className="animate-fade-up space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">ชุดกลุ่มกลาง (Templates)</h1>
          <p className="mt-1 text-sm text-slate-600">
            สร้างและจัดเตรียมชุดกลุ่มมาตรฐาน (เช่น รุ่น 1–65, แผนกในบริษัท, สายครอบครัว) เพื่อนำไปใช้ซ้ำตอนสร้างงาน
          </p>
        </div>

        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          สร้างชุดกลุ่มใหม่
        </Button>
      </div>

      <TemplateFormDialog
        key={editingTpl ? editingTpl.id : dialogOpen ? "create-open" : "create-closed"}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        editing={editingTpl}
        onCreated={(id) => setSelectedId(id)}
      />

      {templates.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-[#7a1228]">
              <Layers className="h-6 w-6" />
            </div>
            <h2 className="mt-4 text-base font-bold text-stone-900">
              ยังไม่มีชุดกลุ่มกลางในระบบ
            </h2>
            <p className="mt-1 max-w-sm text-sm text-stone-500">
              สร้างชุดกลุ่มแรกเพื่อนำไปคัดลอกใช้ตอนสร้างงานใหม่ได้อย่างรวดเร็ว
            </p>
            <Button onClick={openCreate} className="mt-5">
              <Plus className="h-4 w-4" />
              สร้างชุดกลุ่มใหม่
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left column: Templates list */}
          <div className="space-y-2.5 lg:col-span-4">
            {templates.map((tpl) => {
              const isSelected = activeTemplate?.id === tpl.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(tpl.id);
                    setBulkPrefix(`${tpl.unit_label} `);
                    setEditingItemId(null);
                  }}
                  className={`w-full rounded-2xl border p-4 text-left transition ${
                    isSelected
                      ? "border-[#7a1228] bg-white ring-1 ring-[#7a1228] shadow-sm"
                      : "border-stone-200 bg-white hover:border-rose-200"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-bold text-slate-900">{tpl.name}</p>
                    <Badge variant={isSelected ? "default" : "secondary"}>
                      {tpl.items.length} {tpl.unit_label}
                    </Badge>
                  </div>
                  {tpl.description && (
                    <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                      {tpl.description}
                    </p>
                  )}
                </button>
              );
            })}
          </div>

          {/* Right column: Active template editor */}
          {activeTemplate && (
            <Card className="lg:col-span-8">
              <CardHeader className="border-b border-slate-100 pb-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <CardTitle>{activeTemplate.name}</CardTitle>
                      <Badge variant="default">
                        คำเรียกหน่วย: &quot;{activeTemplate.unit_label}&quot;
                      </Badge>
                    </div>
                    {activeTemplate.description && (
                      <CardDescription className="mt-1">
                        {activeTemplate.description}
                      </CardDescription>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => openEdit(activeTemplate)}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      แก้ไขชุด
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isPending}
                      onClick={() => handleDeleteTemplate(activeTemplate)}
                      className="text-red-600 hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      ลบ
                    </Button>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="space-y-5 pt-5">
                {/* Add tools */}
                <div className="grid gap-4 md:grid-cols-2">
                  <form
                    onSubmit={handleAddItem}
                    className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
                  >
                    <p className="text-xs font-bold text-slate-800">
                      เพิ่ม{activeTemplate.unit_label}ทีละรายการ
                    </p>
                    <Input
                      required
                      disabled={isPending}
                      value={newLabel}
                      onChange={(e) => setNewLabel(e.target.value)}
                      placeholder={`ชื่อ${activeTemplate.unit_label} เช่น ฝ่ายขาย / VIP`}
                      className="bg-white"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <Input
                        disabled={isPending}
                        value={newRepName}
                        onChange={(e) => setNewRepName(e.target.value)}
                        placeholder="ตัวแทน (ไม่บังคับ)"
                        className="bg-white text-xs"
                      />
                      <Input
                        disabled={isPending}
                        value={newRepContact}
                        onChange={(e) => setNewRepContact(e.target.value)}
                        placeholder="เบอร์/LINE (ไม่บังคับ)"
                        className="bg-white text-xs"
                      />
                    </div>
                    <Button type="submit" size="sm" disabled={isPending} className="w-full">
                      <Plus className="h-3.5 w-3.5" />
                      เพิ่มรายการ
                    </Button>
                  </form>

                  <form
                    onSubmit={handleBulkGenerate}
                    className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
                  >
                    <p className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                      <Zap className="h-3.5 w-3.5 text-amber-500" />
                      สร้างแบบรันตัวเลข (Batch)
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <Label className="text-[11px] text-slate-500">คำนำหน้า</Label>
                        <Input
                          disabled={isPending}
                          value={bulkPrefix}
                          onChange={(e) => setBulkPrefix(e.target.value)}
                          className="bg-white text-xs"
                        />
                      </div>
                      <div>
                        <Label className="text-[11px] text-slate-500">ตั้งแต่เลข</Label>
                        <Input
                          type="number"
                          min={1}
                          max={999}
                          disabled={isPending}
                          value={bulkStart}
                          onChange={(e) => setBulkStart(e.target.value)}
                          className="bg-white text-center text-xs"
                        />
                      </div>
                      <div>
                        <Label className="text-[11px] text-slate-500">ถึงเลข</Label>
                        <Input
                          type="number"
                          min={1}
                          max={999}
                          disabled={isPending}
                          value={bulkEnd}
                          onChange={(e) => setBulkEnd(e.target.value)}
                          className="bg-white text-center text-xs"
                        />
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-500">
                      ตัวอย่าง: &quot;{bulkPrefix}{bulkStart}&quot; ถึง &quot;{bulkPrefix}{bulkEnd}&quot; (ข้ามรหัสที่มีอยู่แล้วให้อัตโนมัติ)
                    </p>
                    <Button
                      type="submit"
                      size="sm"
                      variant="outline"
                      disabled={isPending}
                      className="w-full"
                    >
                      สร้างรายการอัตโนมัติ
                    </Button>
                  </form>
                </div>

                {/* Items table */}
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  {activeTemplate.items.length === 0 ? (
                    <div className="p-8 text-center text-sm text-slate-500">
                      ยังไม่มีรายการในชุดกลุ่มนี้ ลองเพิ่มรายการด้านบนได้เลย
                    </div>
                  ) : (
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                        <tr>
                          <th className="px-3.5 py-2.5">#</th>
                          <th className="px-3.5 py-2.5">ชื่อ{activeTemplate.unit_label}</th>
                          <th className="px-3.5 py-2.5">รหัส (?group=)</th>
                          <th className="px-3.5 py-2.5">ตัวแทนเริ่มต้น</th>
                          <th className="px-3.5 py-2.5 text-right">จัดการ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {activeTemplate.items.map((item, idx) => {
                          const isEditing = editingItemId === item.id;
                          return (
                            <tr key={item.id}>
                              <td className="px-3.5 py-2.5 text-xs text-slate-400">
                                {idx + 1}
                              </td>
                              <td className="px-3.5 py-2.5 font-semibold text-slate-900">
                                {isEditing ? (
                                  <Input
                                    value={editItemLabel}
                                    onChange={(e) => setEditItemLabel(e.target.value)}
                                    className="h-8 text-xs"
                                  />
                                ) : (
                                  item.label
                                )}
                              </td>
                              <td className="px-3.5 py-2.5 font-mono text-xs text-slate-500">
                                {item.code}
                              </td>
                              <td className="px-3.5 py-2.5 text-xs">
                                {isEditing ? (
                                  <div className="flex gap-1.5">
                                    <Input
                                      value={editItemRepName}
                                      onChange={(e) => setEditItemRepName(e.target.value)}
                                      placeholder="ชื่อตัวแทน"
                                      className="h-8 text-xs"
                                    />
                                    <Input
                                      value={editItemRepContact}
                                      onChange={(e) => setEditItemRepContact(e.target.value)}
                                      placeholder="เบอร์/LINE"
                                      className="h-8 text-xs"
                                    />
                                  </div>
                                ) : (
                                  <div>
                                    <span className="font-medium text-slate-800">
                                      {item.rep_name ?? "-"}
                                    </span>
                                    {item.rep_contact && (
                                      <span className="ml-1 text-slate-500">
                                        ({item.rep_contact})
                                      </span>
                                    )}
                                  </div>
                                )}
                              </td>
                              <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                                {isEditing ? (
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      disabled={isPending}
                                      onClick={() => handleSaveItemEdit(item.id)}
                                      className="inline-flex items-center gap-1 rounded-lg bg-[#7a1228] px-2 py-1 text-xs font-semibold text-white hover:bg-[#660019]"
                                    >
                                      <Save className="h-3 w-3" />
                                      บันทึก
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setEditingItemId(null)}
                                      className="rounded-lg bg-slate-100 p-1 text-slate-600"
                                    >
                                      <X className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                ) : (
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingItemId(item.id);
                                        setEditItemLabel(item.label);
                                        setEditItemRepName(item.rep_name ?? "");
                                        setEditItemRepContact(item.rep_contact ?? "");
                                      }}
                                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                                      title="แก้ไขรายการ"
                                    >
                                      <Pencil className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isPending}
                                      onClick={() => handleDeleteItem(item.id, item.label)}
                                      className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                                      title="ลบรายการ"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
