/** Explicit, non-sensitive feedback returned from administrative server actions. */
export type FormActionResult = {
  ok: boolean;
  message: string;
  /** Name of the field the error is about; shown under that field. */
  field?: string;
};

export type FormAction = (data: FormData) => Promise<void | FormActionResult>;
