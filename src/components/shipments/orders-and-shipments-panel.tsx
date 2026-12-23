"use client";

import Link from "next/link";
import { Package, Ship, ArrowRight } from "lucide-react";
import { OrderSummary } from "@/lib/services/orders";
import { ShipmentRecord } from "@/lib/services/shipments";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface OrdersAndShipmentsPanelProps {
  orders: OrderSummary[];
  shipments: ShipmentRecord[];
}

export function OrdersAndShipmentsPanel({
  orders,
  shipments,
}: OrdersAndShipmentsPanelProps) {
  if (orders.length === 0) return null;

  return (
    <div className="space-y-3 mb-6">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-text-primary flex items-center gap-2">
          <Package className="h-4 w-4 text-primary" />
          Orders &amp; Their Shipments ({orders.length})
        </h2>
        <Link
          href="/app/orders"
          className="text-xs font-medium text-primary hover:underline"
        >
          Manage all orders
        </Link>
      </div>

      <div className="space-y-3">
        {orders.map((order) => {
          const orderShipments = shipments.filter((s) => s.orderId === order.id);
          return (
            <Card key={order.id} className="overflow-hidden border-border bg-surface">
              <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-surface-subtle/50 border-b border-border/60">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/app/orders/${order.id}`}
                      className="text-sm font-semibold text-text-primary hover:text-primary"
                    >
                      {order.orderNumber}
                    </Link>
                    <Badge variant="outline" className="text-[10px]">
                      {order.orderStatusLabel}
                    </Badge>
                    <span className="text-xs text-text-muted tabular-nums">
                      {order.currencyCode} {order.totalAmount.toLocaleString()}
                    </span>
                  </div>
                  <p className="text-xs text-text-secondary mt-0.5 truncate">
                    {order.companyName || order.dealName || "Export Order"} · {order.incoterm}
                    {order.namedPlace ? ` ${order.namedPlace}` : ""}
                  </p>
                </div>

                <Link
                  href={`/app/orders/${order.id}`}
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline shrink-0"
                >
                  Open order
                  <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
                </Link>
              </div>

              {orderShipments.length === 0 ? (
                <div className="px-4 py-2.5 text-xs text-text-muted">
                  No shipments scheduled for this order yet.
                </div>
              ) : (
                <div className="divide-y divide-border/60">
                  {orderShipments.map((sh) => (
                    <div
                      key={sh.id}
                      className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <Ship className="h-3.5 w-3.5 text-primary shrink-0" />
                        <span className="font-medium text-text-primary">
                          {sh.shipmentNumber}
                        </span>
                        <span className="text-text-muted">
                          {sh.carrierName || sh.transportMode}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        {sh.shipmentStatus === "delayed" && (
                          <Badge variant="warning" className="text-[10px]">
                            Delayed
                          </Badge>
                        )}
                        <Badge variant="info" className="text-[10px]">
                          {sh.shipmentStatusLabel}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
