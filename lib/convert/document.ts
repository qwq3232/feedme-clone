import type { Article } from "./extract";

export function isWebUrl(value: string): boolean {
  const trimmed = value.trim();
  return /^https?:\/\/[^\s/]/i.test(trimmed) && !/\s/.test(trimmed) && URL.canParse(trimmed);
}

export function toMarkdownDocument({ title, author, url, markdown }: Article): string {
  const meta = [author && `- 저자: ${author}`, `- 원본: ${url}`].filter(Boolean).join("\n");
  return `# ${title}\n\n${meta}\n\n${markdown}\n`;
}

export function toFileName(title: string): string {
  const name = Array.from(title.replace(/[<>:"/\\|?*\u0000-\u001f]/g, " ").replace(/\s+/g, " "))
    .slice(0, 80)
    .join("")
    .replace(/^[. ]+|[. ]+$/g, "");
  // Windows가 예약한 장치 이름은 파일 이름으로 쓸 수 없다.
  const safe = /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(name) ? `${name}_` : name;
  return `${safe || "document"}.md`;
}

export function withPrompt(prompt: string, markdown: string): string {
  return prompt.trim() ? `${prompt.trim()}\n\n${markdown}` : markdown;
}
