import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";

export type Manual = {
  slug: string;
  file: string;
  title: string;
  description: string;
  category: string;
  categoryDescription: string;
};

const manuals: Manual[] = [
  { slug: "system-introduction", file: "01-System-Introduction.md", title: "System Introduction", description: "Understand the system, business cycle, and essential money and stock terms.", category: "Getting Started", categoryDescription: "Start here to understand how the system and business fit together." },
  { slug: "owner-operations", file: "02-Owner-Operations-Manual.md", title: "Owner Operations Manual", description: "Set up the business, run daily operations, and review owner controls.", category: "Owner Management", categoryDescription: "Setup, oversight, and owner workflows." },
  { slug: "employee-training", file: "03-Employee-Training-Manual.md", title: "Employee Training Manual", description: "A practical guide for staff using the POS and handling stock and cash.", category: "Employee Training", categoryDescription: "Employee procedures and training material." },
  { slug: "daily-operations", file: "04-Daily-Operations-Checklist.md", title: "Daily Operations Checklist", description: "Opening, during-shift, and closing tasks for a consistent business day.", category: "Daily Operations", categoryDescription: "Daily opening, selling, and closing routines." },
  { slug: "accounting-finance", file: "05-Accounting-and-Finance-Guide.md", title: "Accounting and Finance Guide", description: "Learn the ledger, cash reconciliation, financial statements, and reports.", category: "Finance & Accounting", categoryDescription: "Understand cash, bookkeeping, and financial reporting." },
  { slug: "inventory-production", file: "06-Inventory-and-Production-Guide.md", title: "Inventory and Production Guide", description: "Manage stock, purchases, recipes, production batches, and reconciliation.", category: "Inventory & Production", categoryDescription: "Follow stock from supplier through finished goods." },
  { slug: "training-exercises", file: "07-Practical-Training-Exercises.md", title: "Practical Training Exercises", description: "Practice key workflows with clearly marked hypothetical examples.", category: "Employee Training", categoryDescription: "Employee procedures and training material." },
  { slug: "glossary", file: "08-Glossary-of-Terms.md", title: "Glossary of Terms", description: "Plain-language definitions for business, inventory, and accounting terms.", category: "Reference Library", categoryDescription: "Definitions and quick reference material." },
  { slug: "features-limitations", file: "09-System-Features-and-Limitations.md", title: "System Features and Limitations", description: "Check what the application supports and where important limitations remain.", category: "Reference Library", categoryDescription: "Definitions and quick reference material." },
];

export type AvailableManual = Manual & { content: string };

export function getManualMetadata() {
  return manuals;
}

export async function readManual(slug: string): Promise<AvailableManual | null> {
  const manual = manuals.find((item) => item.slug === slug);
  if (!manual) return null;
  try {
    const content = await readFile(path.join(process.cwd(), "docs", "user-manual", manual.file), "utf8");
    return { ...manual, content };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

export async function readAvailableManuals() {
  const results = await Promise.all(manuals.map((manual) => readManual(manual.slug)));
  return results.filter((manual): manual is AvailableManual => manual !== null);
}
