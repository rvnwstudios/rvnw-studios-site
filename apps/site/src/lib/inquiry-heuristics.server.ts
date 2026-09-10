import "server-only";

// Bot heuristics for the "Start A Project" inquiry endpoint. `server-only`
// above makes this a hard build error if anything ever imports this module
// from a Client Component — not just a naming convention. Import only from
// route.ts (or other server-only code); never from InquiryForm.tsx.
//
// Every threshold here is deliberately loose: a false positive silently
// drops a real inquiry with no error shown and no record kept, which is
// worse than letting a handful of bots through.

/** Counts uppercase letters that fall mid-segment (segments split on
 *  space/hyphen/apostrophe) — i.e. capitals a real name wouldn't have,
 *  as opposed to segment-initial capitals ("McDonald", "O'Brien"). */
function countInternalUppercase(value: string): number {
  let count = 0;
  let atSegmentStart = true;
  for (const ch of value) {
    if (ch === " " || ch === "-" || ch === "'" || ch === "’") {
      atSegmentStart = true;
      continue;
    }
    if (/[A-Z]/.test(ch) && !atSegmentStart) count++;
    atSegmentStart = false;
  }
  return count;
}

function looksLikeRandomCase(value: string): boolean {
  // All-caps ("JOHN SMITH") or all-lowercase entry is a common human
  // pattern (caps lock, no shift key) — not a bot signal on its own.
  if (!/[a-z]/.test(value) || !/[A-Z]/.test(value)) return false;
  return countInternalUppercase(value) >= 3;
}

/** Rejects names with no whitespace over ~15 chars, no vowels, or
 *  random mixed-case alternation with no word-like structure. */
export function isHumanLikeName(name: string): boolean {
  const trimmed = name.trim();
  if (!trimmed) return true; // blank is the schema's job, not ours

  const longWithNoSpace = trimmed.length > 15 && !/\s/.test(trimmed);

  const letters = trimmed.replace(/[^a-zA-Z]/g, "");
  // Only judge vowel presence once there's enough length to be meaningful —
  // real 2-3 letter initials/nicknames ("TJ", "CJ") have no vowels.
  const noVowels = letters.length >= 4 && !/[aeiouAEIOU]/.test(letters);

  const randomCase = looksLikeRandomCase(trimmed);

  return !(longWithNoSpace || noVowels || randomCase);
}

function isSequentialDigits(digits: string): boolean {
  let ascending = true;
  let descending = true;
  for (let i = 1; i < digits.length; i++) {
    const diff = digits.charCodeAt(i) - digits.charCodeAt(i - 1);
    if (diff !== 1) ascending = false;
    if (diff !== -1) descending = false;
  }
  return ascending || descending;
}

/** Lightweight US/NANP-shaped check, not a full phone-validation library.
 *  Only flags obviously-fake patterns (all-repeating, sequential) or,
 *  for values that look like a 10/11-digit US number, an invalid NANP
 *  area/exchange code. Values with other digit counts (international
 *  numbers entered without a recognizable US shape) get a pass — we
 *  don't want to flag a real international lead over digit count.
 *
 *  NOTE: unlike the name/message checks, a failure here must NEVER
 *  reject the submission outright (see route.ts) — it only marks the
 *  inquiry for a human to eyeball, since phone is an optional field and
 *  the blast radius of a false positive here is a dropped real lead. */
export function isPlausiblePhone(phone: string): boolean {
  const trimmed = phone.trim();
  if (!trimmed) return true; // optional field

  const digits = trimmed.replace(/\D/g, "");
  if (digits.length < 7) return false;
  if (/^(\d)\1+$/.test(digits)) return false; // all one repeated digit
  if (isSequentialDigits(digits)) return false; // 1234567890 / 9876543210 etc.

  const looksNANP = digits.length === 10 || (digits.length === 11 && digits.startsWith("1"));
  if (looksNANP) {
    const ten = digits.length === 11 ? digits.slice(1) : digits;
    // NANP area codes and exchange codes can't start with 0 or 1.
    if (/^[01]/.test(ten) || /^[01]/.test(ten.slice(3))) return false;
  }

  return true;
}

/** Flags short, single-token, no-whitespace strings that read as random
 *  characters rather than language — e.g. "zfLpXpcGekywxjZz". Any message
 *  with whitespace, or 40+ chars, is treated as human-written and skipped:
 *  real inquiries are almost never a single unbroken token this short. */
export function isHumanLikeMessage(text: string): boolean {
  const trimmed = text.trim();
  if (trimmed.length >= 40 || /\s/.test(trimmed)) return true;

  const letters = trimmed.replace(/[^a-zA-Z]/g, "");
  if (letters.length < 6) return true; // too short to judge reliably

  const vowels = (letters.match(/[aeiouAEIOU]/g) || []).length;
  const vowelRatio = vowels / letters.length;
  // Real English text is roughly ~38-40% vowels; this leaves a wide margin
  // on both sides before treating the ratio itself as a signal.
  const nonLinguistic = vowelRatio < 0.15 || vowelRatio > 0.85;

  return !(nonLinguistic || looksLikeRandomCase(trimmed));
}

/** Runs the two BLOCKING heuristics (name, message) against an
 *  already-schema-validated payload. Phone is deliberately excluded —
 *  see isPlausiblePhone's note above; call it separately and never let
 *  its result reject a submission. Returns the first failed check, or
 *  null if both pass. */
export function detectBlockingBotHeuristic(data: {
  name: string;
  projectDetails: string;
}): "name_heuristic" | "message_heuristic" | null {
  if (!isHumanLikeName(data.name)) return "name_heuristic";
  if (!isHumanLikeMessage(data.projectDetails)) return "message_heuristic";
  return null;
}
