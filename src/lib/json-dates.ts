/** Helpers to check that a JSON body sends dates as ISO strings (REQ-MOB-008). */

export interface DateField {
  path: string;
  value: unknown;
}

/** Every non-null field whose name ends in `At`, e.g. `generatedAt` or `history.0.startedAt`. */
export function dateFields(value: unknown, path = ""): DateField[] {
  if (Array.isArray(value)) return value.flatMap((item, index) => dateFields(item, join(path, String(index))));
  if (value === null || typeof value !== "object") return [];
  return Object.entries(value).flatMap(([key, child]) => {
    const childPath = join(path, key);
    if (/[a-z]At$/.test(key) && child !== null) return [{ path: childPath, value: child }];
    return dateFields(child, childPath);
  });
}

const join = (path: string, key: string) => (path ? `${path}.${key}` : key);

const ISO_DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

export function isIsoDateTime(value: unknown): boolean {
  return typeof value === "string" && ISO_DATE_TIME.test(value) && !Number.isNaN(Date.parse(value));
}
