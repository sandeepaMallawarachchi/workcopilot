/**
 * Maps the loose names people (and models) use — "projectlens", "Personal
 * email", "avant custom builds" — to one exact allowed identifier. Only ever
 * returns an entry from `allowed`, so access rules are unchanged; an ambiguous
 * or unknown name throws with the valid choices so the model can retry.
 */

const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

export function resolveName(
  input: string,
  allowed: string[],
  o: {
    /** e.g. "repository", used in error messages. */
    kind: string;
    /** Alternative names per entry (e.g. a mailbox's address). */
    aliases?: (entry: string) => string[];
    /** Filler words to drop from the input, e.g. "email" in "personal email". */
    filler?: RegExp;
  },
): string {
  const raw = input.trim();
  const exact = allowed.find((a) => a.toLowerCase() === raw.toLowerCase());
  if (exact) return exact;
  const names = (a: string) => [a, a.split("/").pop()!, ...(o.aliases?.(a) ?? [])];
  const wanted = normalize(o.filler ? raw.replace(o.filler, " ") : raw);
  const unique = (list: string[]) => (list.length === 1 ? list[0] : undefined);
  const match =
    wanted &&
    (unique(allowed.filter((a) => names(a).some((n) => normalize(n) === wanted))) ??
      unique(
        allowed.filter((a) =>
          names(a).some((n) => {
            const v = normalize(n);
            return v.length >= 3 && (v.includes(wanted) || wanted.includes(v));
          }),
        ),
      ));
  if (match) return match;
  const close = wanted
    ? allowed.filter((a) =>
        names(a).some((n) => normalize(n).includes(wanted.slice(0, 4))),
      )
    : [];
  const choices = (close.length ? close : allowed).slice(0, 15).join(", ");
  throw new Error(
    `Unknown or ambiguous ${o.kind} "${raw.slice(0, 80)}". Use one of: ${choices || "(none)"}`,
  );
}
