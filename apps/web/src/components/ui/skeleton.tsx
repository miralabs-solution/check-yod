import { cn } from "@/lib/utils";

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn("animate-pulse rounded-xl bg-slate-200/75", className)}
      {...props}
    />
  );
}

export { Skeleton };
