"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { AvailableManual } from "@/lib/knowledge-centre/content";
import { KnowledgeLibrary, KnowledgeSearch } from "./knowledge-library";
import { useState } from "react";

export function KnowledgeLibraryPage({ manuals, missingFiles }: { manuals: AvailableManual[]; missingFiles: string[] }) {
  const [query, setQuery] = useState("");
  return <main className="mx-auto w-full max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
    <Link href="/dashboard" className="inline-flex items-center gap-2 text-sm font-semibold text-gray-600 hover:text-gray-900"><ArrowLeft className="h-4 w-4" />Back to dashboard</Link>
    <header className="space-y-5"><div><p className="text-sm font-semibold text-amber-700">Business learning library</p><h1 className="mt-1 text-3xl font-extrabold tracking-tight text-gray-950 sm:text-4xl">Owner&apos;s Knowledge Centre</h1><p className="mt-2 text-base text-gray-600">Learn, manage and understand your business operations.</p></div><KnowledgeSearch value={query} onChange={setQuery} /></header>
    {missingFiles.length > 0 && <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"><p className="font-semibold">Some manual files are unavailable:</p><ul className="mt-2 list-disc pl-5">{missingFiles.map((file) => <li key={file}><code>{file}</code></li>)}</ul></div>}
    {manuals.length ? <KnowledgeLibrary manuals={manuals} query={query} /> : <div role="status" className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">No manual files are currently available. Add the documented Markdown manuals to <code>docs/user-manual/</code>.</div>}
  </main>;
}
