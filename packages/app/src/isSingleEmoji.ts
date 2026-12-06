// Kept in step with the Shad emoji picker's copy (shad.mp-lb.dev/r/emoji-picker.json).
const keycapEmojiPattern = /^[#*0-9]️?⃣$/u;

// One pictograph with an optional variation selector and skin tone. Lone
// regional indicators count as Emoji_Presentation but are half a flag.
const pictograph =
  "(?:(?!\\p{Regional_Indicator})(?:\\p{Extended_Pictographic}|\\p{Emoji_Presentation}))\\uFE0F?\\p{Emoji_Modifier}?";

const singleEmojiPattern = new RegExp(
  `^(?:\\p{Regional_Indicator}{2}|${pictograph}(?:\\u200D${pictograph})*)$`,
  "u",
);

/**
 * Whether `value` is exactly one emoji: a pictograph (with optional skin tone
 * and ZWJ sequences), a flag, or a keycap. Surrounding whitespace is ignored.
 * Use it to build a strict emoji schema in your validation library.
 */
export const isSingleEmoji = (value: string): boolean => {
  const trimmedValue = value.trim();

  return (
    keycapEmojiPattern.test(trimmedValue) ||
    singleEmojiPattern.test(trimmedValue)
  );
};
