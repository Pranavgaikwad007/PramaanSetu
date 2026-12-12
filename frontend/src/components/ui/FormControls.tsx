import {
  forwardRef,
  type InputHTMLAttributes,
  type LabelHTMLAttributes,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export function Label({ className, ...props }: LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label className={cn("block text-sm font-medium text-navy", className)} {...props} />
  );
}

const baseFieldStyles =
  "w-full rounded-xl border border-navy/15 bg-white px-3.5 py-2.5 text-sm text-charcoal placeholder:text-charcoal/45 transition-colors focus:border-royal focus:outline-none focus:ring-2 focus:ring-royal/20 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-charcoal/50";

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input ref={ref} className={cn(baseFieldStyles, "h-11", className)} {...props} />
  ),
);
Input.displayName = "Input";

export const Select = forwardRef<
  HTMLSelectElement,
  SelectHTMLAttributes<HTMLSelectElement>
>(({ className, children, ...props }, ref) => (
  <div className={cn("relative w-full", className)}>
    <select
      ref={ref}
      className={cn(baseFieldStyles, "h-11 appearance-none truncate pr-9")}
      {...props}
    >
      {children}
    </select>
    <ChevronDown
      className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal/55"
      aria-hidden="true"
    />
  </div>
));
Select.displayName = "Select";

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(baseFieldStyles, "min-h-24 resize-y", className)}
    {...props}
  />
));
Textarea.displayName = "Textarea";
