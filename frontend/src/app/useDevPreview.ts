import { createContext, useContext } from "react";

export interface DevPreviewContextValue {
  isDevPreviewAllowed: boolean;
}

export const DevPreviewContext = createContext<DevPreviewContextValue | null>(null);

export function useDevPreview(): DevPreviewContextValue {
  const context = useContext(DevPreviewContext);
  if (!context) {
    throw new Error("useDevPreview must be used within DevPreviewProvider");
  }
  return context;
}
