"use client";

import { createContext, useContext } from "react";

/** Field name → error message, provided by the surrounding ActionForm. */
export const FieldErrorsContext = createContext<Record<string, string>>({});

/** The server's error for a field, if any (shown under it by Field). */
export function useFieldError(name: string | undefined) {
  const errors = useContext(FieldErrorsContext);
  return name ? errors[name] : undefined;
}
