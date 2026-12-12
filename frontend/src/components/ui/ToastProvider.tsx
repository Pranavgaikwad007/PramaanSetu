import { useCallback, useMemo, useState, type ReactNode } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { ToastContext, type ToastItem } from "@/components/ui/useToast";
import { cn } from "@/lib/utils";

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (toast: Omit<ToastItem, "id">) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
      window.setTimeout(() => {
        dismiss(id);
      }, 4500);
    },
    [dismiss],
  );

  const value = useMemo(() => ({ showToast }), [showToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0 pointer-events-none"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            className={cn(
              "pointer-events-auto flex items-start gap-3 rounded-2xl border bg-white p-4 shadow-lg",
              toast.variant === "success" && "border-teal/30",
              toast.variant === "warning" && "border-amber-300",
              toast.variant === "error" && "border-red-300",
              toast.variant === "info" && "border-royal/25",
            )}
          >
            {toast.variant === "success" ? (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-teal" />
            ) : toast.variant === "warning" || toast.variant === "error" ? (
              <AlertCircle
                className={cn(
                  "mt-0.5 h-5 w-5 shrink-0",
                  toast.variant === "error" ? "text-red-700" : "text-amber-700",
                )}
              />
            ) : (
              <Info className="mt-0.5 h-5 w-5 shrink-0 text-royal" />
            )}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-navy">{toast.title}</p>
              {toast.description ? (
                <p className="mt-0.5 text-xs text-charcoal/75">{toast.description}</p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => dismiss(toast.id)}
              className="rounded-lg p-1 text-charcoal/50 hover:bg-periwinkle/25 hover:text-navy"
              aria-label="Dismiss notification"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
