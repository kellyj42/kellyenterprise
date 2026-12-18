"use client";

interface SectionJumpProps {
  sections: Array<{ id: string; label: string }>;
}

export function SectionJump({ sections }: SectionJumpProps) {
  return (
    <nav aria-label="Page sections" className="sticky top-2 z-20 flex items-center gap-3 rounded-xl border border-gray-200 bg-white/95 px-4 py-3 shadow-sm backdrop-blur">
      <label htmlFor="section-jump" className="shrink-0 text-sm font-semibold text-gray-700">Jump to section</label>
      <select
        id="section-jump"
        defaultValue=""
        className="min-w-0 flex-1 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-200"
        onChange={(event) => {
          const id = event.currentTarget.value;
          if (!id) return;
          const target = document.getElementById(id);
          if (!target) return;
          window.history.replaceState(null, "", `#${id}`);
          target.scrollIntoView({ behavior: "smooth", block: "start" });
        }}
      >
        <option value="" disabled>Select a section</option>
        {sections.map((section) => <option key={section.id} value={section.id}>{section.label}</option>)}
      </select>
    </nav>
  );
}
