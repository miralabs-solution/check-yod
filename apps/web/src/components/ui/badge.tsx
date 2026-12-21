import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium transition-colors",
  {
    variants: {
      variant: {
        default: "border-[#7a1228]/15 bg-[#fdf2f4] text-[#7a1228]",
        success: "border-emerald-200/80 bg-emerald-50/70 text-emerald-800",
        gold: "border-neutral-200 bg-neutral-100 text-neutral-700",
        secondary: "border-transparent bg-neutral-100 text-neutral-600",
        warning: "border-amber-200/80 bg-amber-50/70 text-amber-800",
        destructive: "border-red-200/80 bg-red-50/70 text-red-700",
        outline: "border-neutral-200 bg-white text-neutral-600",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
