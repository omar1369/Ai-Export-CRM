import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/authorization";
import { canViewInternalCosts } from "@/lib/auth/permissions";
import { listKnowledgeItems } from "@/lib/services/knowledge";
import { listPriceLists } from "@/lib/services/quotations";
import { ProductsCatalogueView } from "@/components/products/products-catalogue-view";

export const metadata = {
  title: "Products",
  description: "Unified export catalogue with product specs, certificates, and price lists.",
};

export default async function ProductsPage() {
  const authContext = await getAuthContext();
  if (!authContext || !authContext.organization) {
    redirect("/login");
  }

  const orgId = authContext.organization.id;
  const allowCosts = canViewInternalCosts(authContext.role, authContext.permissions);

  const [items, priceLists] = await Promise.all([
    listKnowledgeItems(orgId).catch(() => []),
    listPriceLists(orgId, authContext.role, authContext.permissions).catch(() => []),
  ]);

  return (
    <ProductsCatalogueView
      items={items}
      priceLists={priceLists}
      canViewInternalCosts={allowCosts}
    />
  );
}
