// A label may hold any text, and what quotes it lands in a comment on GitHub.
export const asCode = (text: string) => `\`${text.replaceAll('`', "'")}\``
