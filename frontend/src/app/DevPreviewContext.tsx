import { useMemo, type ReactNode } from "react";
import { DevPreviewContext } from "@/app/useDevPreview";
import { IS_DEV_FIXTURE_MODE } from "@/services/pramaanService";

/**
 * Provides compile-time gated development fixture status.
 * Does NOT allow switching authorization roles via UI, URL params, or browser storage.
 */
export function DevPreviewProvider({ children }: { children: ReactNode }) {
  const value = useMemo(
    () => ({
      isDevPreviewAllowed: IS_DEV_FIXTURE_MODE,
    }),
    [],
  );

  return (
    <DevPreviewContext.Provider value={value}>{children}</DevPreviewContext.Provider>
  );
}
