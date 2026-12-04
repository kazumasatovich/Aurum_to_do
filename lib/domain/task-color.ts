/** Persist task colours as six-digit sRGB, including black. */
export const validTaskColor = (value?: string) =>
  typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : undefined;
