import { requireKnowledgeOwner } from "@/lib/knowledge-centre/authorization";
import { getManualMetadata, readAvailableManuals } from "@/lib/knowledge-centre/content";
import { KnowledgeLibraryPage } from "@/components/knowledge-centre/knowledge-library-page";

export const instant = false;

export default async function KnowledgePage() {
  await requireKnowledgeOwner();
  const manuals = await readAvailableManuals();
  const availableFiles = new Set(manuals.map((manual) => manual.file));
  const missingFiles = getManualMetadata().filter((manual) => !availableFiles.has(manual.file)).map((manual) => manual.file);
  return <KnowledgeLibraryPage manuals={manuals} missingFiles={missingFiles} />;
}
