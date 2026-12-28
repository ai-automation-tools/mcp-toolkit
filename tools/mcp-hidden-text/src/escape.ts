// Every string the tool prints goes through here: a finding must show a hidden character, never
// pass it on to the terminal, the page or the next program. Pure: no Node built-ins.

const HIDDEN = /[\p{Cc}\p{Cf}\p{Co}\p{Cn}\p{Cs}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}]/gu;

export const codepoint = (c: string) => `U+${c.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0")}`;

/** `s` with every character a person can't see written as `<U+XXXX>`. */
export const escape = (s: string) => s.replace(HIDDEN, (c) => `<${codepoint(c)}>`);
