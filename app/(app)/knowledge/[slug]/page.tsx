import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, BookOpen } from "lucide-react";
import { requireKnowledgeOwner } from "@/lib/knowledge-centre/authorization";
import { readAvailableManuals, readManual } from "@/lib/knowledge-centre/content";
import { getHeadings, MarkdownDocument } from "@/lib/knowledge-centre/markdown";

export const instant = false;

export default async function ManualPage({ params }: { params: Promise<{ slug: string }> }) {
  await requireKnowledgeOwner();
  const { slug } = await params;
  const manual = await readManual(slug);
  if (!manual) notFound();
  const available = await readAvailableManuals();
  const index = available.findIndex((item) => item.slug === slug);
  const previous = available[index - 1];
  const next = available[index + 1];
  const headings = getHeadings(manual.content);

  return <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
    <div className="mb-7 flex flex-wrap items-center justify-between gap-3"><Link href="/knowledge" className="inline-flex items-center gap-2 text-sm font-semibold text-gray-600 hover:text-gray-900"><ArrowLeft className="h-4 w-4" />Return to library</Link><span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">{manual.category}</span></div>
    <header className="mb-8 border-b border-gray-200 pb-6"><p className="text-sm font-semibold text-amber-700">Owner&apos;s Knowledge Centre</p><h1 className="mt-2 text-3xl font-extrabold tracking-tight text-gray-950">{manual.title}</h1><p className="mt-2 max-w-3xl text-sm leading-6 text-gray-600">{manual.description}</p></header>
    <div className="grid gap-9 lg:grid-cols-[230px_minmax(0,1fr)]">
      <aside className="lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:self-start lg:overflow-y-auto"><details className="group rounded-xl border border-gray-200 bg-white p-4 lg:block" open><summary className="cursor-pointer list-none text-sm font-bold text-gray-900">On this page</summary><nav aria-label="Table of contents" className="mt-3 space-y-1">{headings.filter((heading) => heading.level > 1).map((heading, itemIndex) => <a key={`${heading.id}-${itemIndex}`} href={`#${heading.id}`} className={`block rounded-lg py-1.5 pr-2 text-sm leading-5 text-gray-600 hover:bg-amber-50 hover:text-amber-800 ${heading.level > 2 ? "pl-5" : "pl-2 font-medium"}`}>{heading.text}</a>)}</nav></details></aside>
      <article className="min-w-0 rounded-2xl border border-gray-200 bg-white p-5 shadow-2xs sm:p-8 lg:p-10"><MarkdownDocument markdown={manual.content} /><nav aria-label="Manual navigation" className="mt-12 grid gap-3 border-t border-gray-200 pt-6 sm:grid-cols-2"><div>{previous && <Link href={`/knowledge/${previous.slug}`} className="flex h-full items-center gap-3 rounded-xl border border-gray-200 p-4 hover:border-amber-300"><ArrowLeft className="h-4 w-4 text-amber-700" /><span><span className="block text-xs text-gray-500">Previous manual</span><span className="font-semibold text-gray-900">{previous.title}</span></span></Link>}</div><div>{next && <Link href={`/knowledge/${next.slug}`} className="flex h-full items-center justify-end gap-3 rounded-xl border border-gray-200 p-4 text-right hover:border-amber-300"><span><span className="block text-xs text-gray-500">Next manual</span><span className="font-semibold text-gray-900">{next.title}</span></span><ArrowRight className="h-4 w-4 text-amber-700" /></Link>}</div></nav><Link href="/knowledge" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-amber-800 hover:text-amber-950"><BookOpen className="h-4 w-4" />Back to all manuals</Link></article>
    </div>
  </main>;
}
