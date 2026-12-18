import Link from "next/link";
import { Fragment, ReactNode } from "react";

export type Heading = { level: number; text: string; id: string };
type Block =
  | { type: "heading"; level: number; text: string; id: string }
  | { type: "paragraph"; text: string }
  | { type: "quote"; text: string }
  | { type: "list"; ordered: boolean; items: string[] }
  | { type: "code"; language: string; text: string }
  | { type: "table"; rows: string[][] }
  | { type: "rule" };

export function slugifyHeading(text: string) {
  return text.toLowerCase().replace(/[`*_~]/g, "").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "section";
}

function plainHeading(text: string) {
  return text.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/[`*_~]/g, "").trim();
}

function parseBlocks(markdown: string): Block[] {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const blocks: Block[] = [];
  const usedIds = new Map<string, number>();
  let index = 0;
  const addHeading = (level: number, text: string) => {
    const clean = plainHeading(text);
    const base = slugifyHeading(clean);
    const count = usedIds.get(base) ?? 0;
    usedIds.set(base, count + 1);
    blocks.push({ type: "heading", level, text: clean, id: count ? `${base}-${count + 1}` : base });
  };

  while (index < lines.length) {
    const line = lines[index];
    if (!line.trim()) { index++; continue; }
    const fence = line.match(/^\s*```([^\s`]*)\s*$/);
    if (fence) {
      const code: string[] = [];
      index++;
      while (index < lines.length && !/^\s*```\s*$/.test(lines[index])) code.push(lines[index++]);
      if (index < lines.length) index++;
      blocks.push({ type: "code", language: fence[1], text: code.join("\n") });
      continue;
    }
    const heading = line.match(/^ {0,3}(#{1,6})\s+(.+?)\s*#*\s*$/);
    if (heading) { addHeading(heading[1].length, heading[2]); index++; continue; }
    if (/^\s*(---+|___+|\*\*\*+)\s*$/.test(line)) { blocks.push({ type: "rule" }); index++; continue; }
    if (/^\s*>/.test(line)) {
      const quote: string[] = [];
      while (index < lines.length && /^\s*>/.test(lines[index])) quote.push(lines[index++].replace(/^\s*>\s?/, ""));
      blocks.push({ type: "quote", text: quote.join(" ") });
      continue;
    }
    if (line.includes("|") && index + 1 < lines.length && /^\s*\|?\s*:?-{3,}/.test(lines[index + 1])) {
      const tableLines = [line];
      index += 2;
      while (index < lines.length && lines[index].includes("|")) tableLines.push(lines[index++]);
      const rows = tableLines.map((row) => row.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((cell) => cell.trim()));
      blocks.push({ type: "table", rows: [rows[0], ...rows.slice(2)] });
      continue;
    }
    const list = line.match(/^\s*(?:[-+*]\s+|\d+[.)]\s+)/);
    if (list) {
      const ordered = /^\s*\d/.test(line);
      const items: string[] = [];
      while (index < lines.length) {
        const item = lines[index].match(/^\s*(?:[-+*]\s+|\d+[.)]\s+)(.*)$/);
        if (!item) break;
        items.push(item[1]); index++;
      }
      blocks.push({ type: "list", ordered, items });
      continue;
    }
    const paragraph = [line.trim()];
    index++;
    while (index < lines.length && lines[index].trim() && !/^\s*(?:#{1,6}\s|```|>|[-+*]\s|\d+[.)]\s)/.test(lines[index]) && !/^\s*(---+|___+|\*\*\*+)\s*$/.test(lines[index])) paragraph.push(lines[index++].trim());
    blocks.push({ type: "paragraph", text: paragraph.join(" ") });
  }
  return blocks;
}

function inline(text: string): ReactNode[] {
  const output: ReactNode[] = [];
  const pattern = /\[([^\]]+)\]\(([^)]+)\)|`([^`]+)`|\*\*([^*]+)\*\*|__([^_]+)__|\*([^*]+)\*|_([^_]+)_/g;
  let last = 0;
  let match: RegExpExecArray | null;
  let key = 0;
  while ((match = pattern.exec(text))) {
    if (match.index > last) output.push(text.slice(last, match.index));
    const value = match[0];
    if (match[1] !== undefined) {
      const label = match[1];
      const href = match[2];
      const internalFile = href.match(/^(?:\.\/)?(\d{2}-[^#)]+\.md)(?:#([^)]*))?$/);
      if (internalFile) {
        const slug = manualsByFile.get(internalFile[1]);
        output.push(slug ? <Link key={key++} className="text-amber-700 underline decoration-amber-300 underline-offset-2 hover:text-amber-900" href={`/knowledge/${slug}${internalFile[2] ? `#${internalFile[2]}` : ""}`}>{label}</Link> : label);
      } else if (/^https?:\/\//i.test(href)) {
        output.push(<a key={key++} href={href} target="_blank" rel="noreferrer" className="text-amber-700 underline decoration-amber-300 underline-offset-2 hover:text-amber-900">{label}</a>);
      } else {
        output.push(label);
      }
    } else if (match[3] !== undefined) output.push(<code key={key++} className="rounded bg-gray-100 px-1.5 py-0.5 font-mono text-[0.92em] text-gray-800">{match[3]}</code>);
    else if (match[4] || match[5]) output.push(<strong key={key++} className="font-semibold text-gray-900">{match[4] ?? match[5]}</strong>);
    else output.push(<em key={key++}>{match[6] ?? match[7]}</em>);
    last = match.index + value.length;
  }
  if (last < text.length) output.push(text.slice(last));
  return output.map((part, i) => <Fragment key={i}>{part}</Fragment>);
}

const manualsByFile = new Map([
  ["01-System-Introduction.md", "system-introduction"], ["02-Owner-Operations-Manual.md", "owner-operations"], ["03-Employee-Training-Manual.md", "employee-training"], ["04-Daily-Operations-Checklist.md", "daily-operations"], ["05-Accounting-and-Finance-Guide.md", "accounting-finance"], ["06-Inventory-and-Production-Guide.md", "inventory-production"], ["07-Practical-Training-Exercises.md", "training-exercises"], ["08-Glossary-of-Terms.md", "glossary"], ["09-System-Features-and-Limitations.md", "features-limitations"],
]);

export function MarkdownDocument({ markdown }: { markdown: string }) {
  const blocks = parseBlocks(markdown);
  return <div className="max-w-none space-y-5 text-[15px] leading-7 text-gray-700">
    {blocks.map((block, index) => {
      if (block.type === "heading") {
        const classes = block.level <= 2 ? "mt-10 border-b border-gray-100 pb-2 text-xl font-bold tracking-tight text-gray-900" : "mt-8 text-lg font-bold tracking-tight text-gray-900";
        const children = inline(block.text);
        if (block.level === 1) return <h1 id={block.id} key={index} className="scroll-mt-24 text-3xl font-extrabold tracking-tight text-gray-950">{children}</h1>;
        if (block.level === 2) return <h2 id={block.id} key={index} className={classes}>{children}</h2>;
        return <h3 id={block.id} key={index} className={classes}>{children}</h3>;
      }
      if (block.type === "paragraph") return <p key={index}>{inline(block.text)}</p>;
      if (block.type === "quote") return <blockquote key={index} className="border-l-4 border-amber-300 pl-4 text-gray-600">{inline(block.text)}</blockquote>;
      if (block.type === "rule") return <hr key={index} className="border-gray-200" />;
      if (block.type === "code") return <pre key={index} className="overflow-x-auto rounded-xl border border-gray-200 bg-gray-950 p-4 text-sm leading-6 text-gray-100"><code data-language={block.language || undefined}>{block.text}</code></pre>;
      if (block.type === "list") {
        const Tag = block.ordered ? "ol" : "ul";
        return <Tag key={index} className={`${block.ordered ? "list-decimal" : "list-disc"} space-y-2 pl-6 marker:text-amber-600`}>{block.items.map((item, itemIndex) => <li key={itemIndex} className="pl-1">{inline(item)}</li>)}</Tag>;
      }
      return <div key={index} className="overflow-x-auto rounded-xl border border-gray-200"><table className="w-full border-collapse text-left text-sm"><thead className="bg-gray-50"><tr>{(block.rows[0] ?? []).map((cell, cellIndex) => <th key={cellIndex} className="border-b border-gray-200 px-4 py-3 font-semibold text-gray-800">{inline(cell)}</th>)}</tr></thead><tbody>{block.rows.slice(1).map((row, rowIndex) => <tr key={rowIndex} className="odd:bg-white even:bg-gray-50/70">{row.map((cell, cellIndex) => <td key={cellIndex} className="border-b border-gray-100 px-4 py-3 align-top">{inline(cell)}</td>)}</tr>)}</tbody></table></div>;
    })}
  </div>;
}

export function getHeadings(markdown: string): Heading[] {
  return parseBlocks(markdown).flatMap((block) => block.type === "heading" ? [{ level: block.level, text: block.text, id: block.id }] : []);
}

export function getSearchEntries(markdown: string) {
  let currentHeading = "Introduction";
  let currentHeadingId = "";
  return parseBlocks(markdown).flatMap((block) => {
    if (block.type === "heading") {
      currentHeading = block.text;
      currentHeadingId = block.id;
      return [{ heading: block.text, headingId: block.id, text: block.text }];
    }
    if (block.type === "paragraph" || block.type === "quote") return [{ heading: currentHeading, headingId: currentHeadingId, text: block.text }];
    if (block.type === "list") return block.items.map((text) => ({ heading: currentHeading, headingId: currentHeadingId, text }));
    if (block.type === "table") return block.rows.slice(1).map((row) => ({ heading: currentHeading, headingId: currentHeadingId, text: row.join(" · ") }));
    return [];
  });
}
