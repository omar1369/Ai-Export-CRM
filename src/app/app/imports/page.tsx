import { redirect } from "next/navigation";
import { constructMetadata } from "@/lib/metadata";
import { getAuthContext } from "@/lib/auth/authorization";
import { listImportBatches } from "@/lib/services/imports";
import { CsvImportWizard } from "@/components/imports/csv-import-wizard";

export const metadata = constructMetadata({
  title: "Customer CSV Import",
  description: "Upload spreadsheets, map columns, resolve duplicates safely, and import customer contacts.",
  path: "/app/imports",
  noIndex: true,
});

export default async function ImportsPage() {
  const authContext = await getAuthContext();
  if (!authContext || !authContext.organization) {
    redirect("/login");
  }

  const batches = await listImportBatches(authContext.organization.id);

  return <CsvImportWizard initialBatches={batches} />;
}
