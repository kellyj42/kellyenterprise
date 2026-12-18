"use client";

import Link from "next/link";
import { useMemo } from "react";
import { ArrowRight, BookOpen, BookText, Search, ShieldCheck } from "lucide-react";
import type { AvailableManual } from "@/lib/knowledge-centre/content";
import { getHeadings, getSearchEntries } from "@/lib/knowledge-centre/markdown";

const categoryOrder = ["Getting Started", "Daily Operations", "Inventory & Production", "Finance & Accounting", "Owner Management", "Employee Training", "Reference Library"];
const categoryIcons = [BookOpen, BookText, BookOpen, BookText, ShieldCheck, BookOpen, BookText];

export function KnowledgeLibrary({ manuals, query }: { manuals: AvailableManual[]; query: string }) {
  const normalized = query.trim().toLowerCase();
  const results = useMemo(
    () => {
      const terms = normalized.split(/\s+/).filter(Boolean);
      return manuals.flatMap((manual) =>
      getSearchEntries(manual.content)
        .filter((entry) => terms.length > 0 && terms.every((term) => entry.text.toLowerCase().includes(term)))
        .map((entry) => {
          const text = entry.text.replace(/\s+/g, " ");
          const matchAt = text.toLowerCase().indexOf(terms[0]);
          const start = Math.max(0, matchAt - 70);
          return { ...entry, manual, preview: `${start ? "…" : ""}${text.slice(start, start + 200)}${start + 200 < text.length ? "…" : ""}` };
        })
      );
    },
    [manuals, normalized]
  );
  const categories = categoryOrder.map((name, index) => ({
    name,
    Icon: categoryIcons[index],
    description: manuals.find((manual) => manual.category === name)?.categoryDescription ?? "Learning resources and reference material.",
    manuals: manuals.filter((manual) => manual.category === name),
  })).filter((category) => category.manuals.length > 0);

  return <div className="space-y-10">
    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Learning overview">
      <div className="rounded-2xl border border-gray-200 bg-white p-5"><p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Available manuals</p><p className="mt-2 text-3xl font-bold text-gray-900">{manuals.length}</p><p className="mt-1 text-sm text-gray-500">Loaded from the owner manual folder</p></div>
      <div className="rounded-2xl border border-gray-200 bg-white p-5"><p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Completed sections</p><p className="mt-2 text-lg font-bold text-gray-900">Not tracked</p><p className="mt-1 text-sm text-gray-500">Progress is not currently saved.</p></div>
      <div className="rounded-2xl border border-gray-200 bg-white p-5"><p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Recently viewed</p><p className="mt-2 text-lg font-bold text-gray-900">Not tracked</p><p className="mt-1 text-sm text-gray-500">Recent reading is not currently saved.</p></div>
      <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5"><p className="text-xs font-semibold uppercase tracking-wide text-amber-800">Suggested next lesson</p><Link href={`/knowledge/${manuals[0].slug}`} className="mt-2 flex items-center justify-between gap-3 font-bold text-gray-900 hover:text-amber-800">{manuals[0].title}<ArrowRight className="h-4 w-4 shrink-0" /></Link><p className="mt-1 text-sm text-gray-600">Begin with the system introduction.</p></div>
    </section>

    {normalized ? <section aria-live="polite">
      <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-bold text-gray-900">Search results</h2><span className="text-sm text-gray-500">{results.length} match{results.length === 1 ? "" : "es"}</span></div>
      {results.length ? <div className="space-y-3">{results.slice(0, 40).map((result, index) => <Link key={`${result.manual.slug}-${result.headingId}-${index}`} href={`/knowledge/${result.manual.slug}${result.headingId ? `#${result.headingId}` : ""}`} className="block rounded-2xl border border-gray-200 bg-white p-5 transition hover:border-amber-300 hover:shadow-sm"><p className="text-xs font-semibold text-amber-700">{result.manual.category} · {result.manual.title}</p><h3 className="mt-1 font-bold text-gray-900">{result.heading}</h3><p className="mt-1 text-sm leading-6 text-gray-600">{result.preview}{result.preview.length === 200 ? "…" : ""}</p></Link>)}</div> : <p className="rounded-2xl border border-dashed border-gray-300 bg-white p-8 text-center text-sm text-gray-500">No matching content in the available manuals.</p>}
    </section> : <section className="space-y-9">
      {categories.map(({ name, Icon, description, manuals: inCategory }) => <div key={name}>
        <div className="mb-4 flex items-start gap-3"><div className="rounded-xl bg-amber-50 p-2.5 text-amber-700"><Icon className="h-5 w-5" /></div><div><h2 className="text-lg font-bold text-gray-900">{name}</h2><p className="mt-0.5 text-sm text-gray-500">{description}</p></div></div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{inCategory.map((manual) => { const sections = getHeadings(manual.content).filter((heading) => heading.level === 2).length; return <Link key={manual.slug} href={`/knowledge/${manual.slug}`} className="group rounded-2xl border border-gray-200 bg-white p-5 transition hover:-translate-y-0.5 hover:border-amber-300 hover:shadow-sm"><div className="flex items-start justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-wide text-amber-700">{manual.category}</p><h3 className="mt-2 font-bold text-gray-900 group-hover:text-amber-800">{manual.title}</h3></div><ArrowRight className="mt-1 h-4 w-4 shrink-0 text-gray-400 transition group-hover:translate-x-0.5 group-hover:text-amber-700" /></div><p className="mt-3 text-sm leading-6 text-gray-600">{manual.description}</p><p className="mt-4 text-xs font-medium text-gray-500">{sections} sections · Available</p></Link>; })}</div>
      </div>)}
    </section>}
  </div>;
}

export function KnowledgeSearch({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return <label className="relative block w-full max-w-xl"><Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" /><span className="sr-only">Search manual content</span><input value={value} onChange={(event) => onChange(event.target.value)} placeholder="Search how to sell, close cash, manage stock…" className="w-full rounded-xl border border-gray-200 bg-white py-3 pl-10 pr-4 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-amber-400 focus:ring-4 focus:ring-amber-100" /></label>;
}
