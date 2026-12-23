"use client";

import * as React from "react";
import Link from "next/link";
import {
  Package,
  ShieldCheck,
  Tag,
  Plus,
  Search,
  AlertTriangle,
  ExternalLink,
  CheckCircle2,
} from "lucide-react";
import { KnowledgeItemRecord } from "@/lib/services/knowledge";
import { PriceListRecord } from "@/lib/services/quotations";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import { useLocale } from "@/components/i18n/locale-provider";

interface ProductsCatalogueViewProps {
  items: KnowledgeItemRecord[];
  priceLists: PriceListRecord[];
  canViewInternalCosts: boolean;
}

type ProductTab = "catalogue" | "certificates" | "price_lists";

export function ProductsCatalogueView({
  items,
  priceLists,
  canViewInternalCosts,
}: ProductsCatalogueViewProps) {
  const { dict } = useLocale();
  const [activeTab, setActiveTab] = React.useState<ProductTab>("catalogue");
  const [search, setSearch] = React.useState("");

  const normalizedQuery = search.trim().toLowerCase();

  const catalogueItems = React.useMemo(
    () =>
      items.filter((item) => {
        if (item.category === "certificate") return false;
        if (!normalizedQuery) return true;
        return (
          item.title.toLowerCase().includes(normalizedQuery) ||
          (item.skuCode || "").toLowerCase().includes(normalizedQuery) ||
          item.content.toLowerCase().includes(normalizedQuery)
        );
      }),
    [items, normalizedQuery]
  );

  const certificateItems = React.useMemo(
    () =>
      items.filter((item) => {
        if (item.category !== "certificate") return false;
        if (!normalizedQuery) return true;
        return (
          item.title.toLowerCase().includes(normalizedQuery) ||
          item.content.toLowerCase().includes(normalizedQuery)
        );
      }),
    [items, normalizedQuery]
  );

  const filteredPriceLists = React.useMemo(
    () =>
      priceLists.filter((pl) => {
        if (!normalizedQuery) return true;
        return (
          pl.name.toLowerCase().includes(normalizedQuery) ||
          pl.items.some(
            (i) =>
              i.productName.toLowerCase().includes(normalizedQuery) ||
              (i.skuCode || "").toLowerCase().includes(normalizedQuery)
          )
        );
      }),
    [priceLists, normalizedQuery]
  );

  return (
    <div className="space-y-6">
      {/* Header — One Primary Action */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text-primary flex items-center gap-2">
            <Package className="h-6 w-6 text-primary" />
            {dict.products.title}
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            {dict.products.subtitle}
          </p>
        </div>

        <Link href="/app/knowledge">
          <Button className="gap-1.5 font-semibold">
            <Plus className="h-4 w-4" />
            {dict.products.addProduct}
          </Button>
        </Link>
      </div>

      {/* Tabs + Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {[
            { key: "catalogue" as const, label: dict.products.catalogueTab, count: catalogueItems.length, icon: Package },
            { key: "certificates" as const, label: dict.products.certificatesTab, count: certificateItems.length, icon: ShieldCheck },
            { key: "price_lists" as const, label: dict.products.priceListsTab, count: priceLists.length, icon: Tag },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`inline-flex items-center gap-1.5 rounded-control px-3 py-2 text-xs font-medium border transition-colors ${
                  active
                    ? "bg-primary text-primary-foreground border-primary font-semibold"
                    : "bg-surface text-text-secondary border-border hover:bg-surface-muted"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
                <span className="text-[10px] opacity-80 tabular-nums">({tab.count})</span>
              </button>
            );
          })}
        </div>

        <div className="w-full sm:w-64">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={dict.products.searchPlaceholder}
            startIcon={<Search className="h-4 w-4" />}
          />
        </div>
      </div>

      {/* Catalogue & Certificates Grid */}
      {(activeTab === "catalogue" || activeTab === "certificates") && (() => {
        const list = activeTab === "catalogue" ? catalogueItems : certificateItems;
        if (list.length === 0) {
          return (
            <Card className="p-8">
              <EmptyState
                icon={activeTab === "catalogue" ? <Package className="h-6 w-6 text-primary" /> : <ShieldCheck className="h-6 w-6 text-primary" />}
                title={activeTab === "catalogue" ? "No products added yet" : "No certificates added yet"}
                description="Add approved specs, packaging formats, and certificates once so every quote and AI draft stays consistent."
                action={
                  <Link href="/app/knowledge">
                    <Button size="sm">Manage Products &amp; Specs</Button>
                  </Link>
                }
              />
            </Card>
          );
        }

        return (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {list.map((item) => (
              <Card key={item.id} className="p-4 flex flex-col justify-between gap-3 border-border bg-surface">
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-text-primary line-clamp-1">
                        {item.title}
                      </h3>
                      {item.skuCode && (
                        <span className="text-[11px] font-mono text-text-muted">
                          SKU: {item.skuCode}
                        </span>
                      )}
                    </div>
                    <Badge
                      variant={
                        item.isExpired
                          ? "danger"
                          : item.approvalStatus === "approved"
                          ? "success"
                          : "warning"
                      }
                      className="text-[10px] shrink-0"
                    >
                      {item.isExpired
                        ? "Expired"
                        : item.approvalStatus === "approved"
                        ? "Approved"
                        : item.approvalStatus}
                    </Badge>
                  </div>

                  <p className="text-xs text-text-secondary line-clamp-3">
                    {item.content}
                  </p>
                </div>

                <div className="pt-2 border-t border-border/60 flex items-center justify-between text-[11px]">
                  <span className="inline-flex items-center gap-1 text-text-muted">
                    {item.visibility === "buyer_safe" ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                        Buyer-safe
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="h-3.5 w-3.5 text-warning" />
                        Internal only
                      </>
                    )}
                  </span>
                  <Link
                    href="/app/knowledge"
                    className="inline-flex items-center gap-1 text-primary font-medium hover:underline"
                  >
                    Edit
                    <ExternalLink className="h-3 w-3" />
                  </Link>
                </div>
              </Card>
            ))}
          </div>
        );
      })()}

      {/* Price Lists */}
      {activeTab === "price_lists" && (
        <div className="space-y-4">
          {filteredPriceLists.length === 0 ? (
            <Card className="p-8">
              <EmptyState
                icon={<Tag className="h-6 w-6 text-primary" />}
                title="No price lists yet"
                description="Create currency-specific price lists inside Quotes to reuse approved unit prices across offers."
                action={
                  <Link href="/app/quotations">
                    <Button size="sm">Open Quotes &amp; Price Lists</Button>
                  </Link>
                }
              />
            </Card>
          ) : (
            filteredPriceLists.map((pl) => (
              <Card key={pl.id} className="overflow-hidden border-border bg-surface">
                <div className="p-4 border-b border-border flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-text-primary">{pl.name}</h3>
                    <p className="text-xs text-text-muted">
                      {pl.currencyCode} · Default Incoterm: {pl.defaultIncoterm} · {pl.items.length} item(s)
                    </p>
                  </div>
                  <Link href="/app/quotations">
                    <Button variant="outline" size="sm" className="text-xs">
                      Manage in Quotes
                    </Button>
                  </Link>
                </div>
                {pl.items.length > 0 && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-start">
                      <thead className="bg-surface-muted/50 text-text-muted uppercase text-[10px]">
                        <tr>
                          <th className="py-2.5 px-4 text-start">Product</th>
                          <th className="py-2.5 px-4 text-start">SKU</th>
                          <th className="py-2.5 px-4 text-start">Pack</th>
                          <th className="py-2.5 px-4 text-end">Unit Price</th>
                          {canViewInternalCosts && (
                            <th className="py-2.5 px-4 text-end">Internal Cost</th>
                          )}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {pl.items.map((item) => (
                          <tr key={item.id}>
                            <td className="py-2.5 px-4 font-medium text-text-primary">
                              {item.productName}
                            </td>
                            <td className="py-2.5 px-4 font-mono text-text-muted">
                              {item.skuCode || "—"}
                            </td>
                            <td className="py-2.5 px-4 text-text-secondary">
                              {item.packSize || item.packagingFormat || "—"}
                            </td>
                            <td className="py-2.5 px-4 text-end font-semibold tabular-nums">
                              {pl.currencyCode} {item.unitPrice.toFixed(2)} / {item.unit}
                            </td>
                            {canViewInternalCosts && (
                              <td className="py-2.5 px-4 text-end text-text-muted tabular-nums">
                                {item.internalUnitCost !== null
                                  ? `${pl.currencyCode} ${item.internalUnitCost.toFixed(2)}`
                                  : "—"}
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>
            ))
          )}
        </div>
      )}
    </div>
  );
}
