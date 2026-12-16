import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

type PriceKind = "salePrice" | "purchasePrice";
type LineItem = Record<string, unknown>;

export async function syncCatalogPriceFromLines(
  businessId: string,
  firmId: string | null | undefined,
  payload: Record<string, unknown>,
  priceKind: PriceKind,
  options: { createMissing?: boolean; updateExisting?: boolean } = {},
) {
  const { createMissing = true, updateExisting = true } = options;
  const lines = Array.isArray(payload.items) ? payload.items as LineItem[] : [];
  const catalogItems = await db.appRecord.findMany({
    where: { businessId, resource: "items", status: "ACTIVE", firmId: firmId || null },
    select: { id: true, title: true, payload: true },
  });
  const itemsByName = new Map(
    catalogItems.map((item) => [item.title.trim().toLocaleLowerCase(), item]),
  );

  for (const line of lines) {
    const title = String(line.name || "").trim();
    const key = title.toLocaleLowerCase();
    if (!key) continue;
    const price = Number(line.price) || 0;
    const item = itemsByName.get(key);

    if (item) {
      if (updateExisting) {
        const itemPayload = item.payload && typeof item.payload === "object" && !Array.isArray(item.payload)
          ? item.payload as Record<string, unknown>
          : {};
        const updatedPayload = { ...itemPayload, [priceKind]: price };
        await db.appRecord.update({
          where: { id: item.id },
          data: { payload: updatedPayload as Prisma.InputJsonValue },
        });
        itemsByName.set(key, { ...item, payload: updatedPayload as unknown as typeof item.payload });
      }
      continue;
    }

    if (!createMissing) continue;
    const newPayload = {
      itemType: "product",
      baseUnit: String(line.unit || "NONE"),
      salePrice: priceKind === "salePrice" ? price : 0,
      purchasePrice: priceKind === "purchasePrice" ? price : 0,
      taxRate: Number(line.tax) || 0,
      openingQuantity: 0,
      stockAtPrice: 0,
      ...(priceKind === "purchasePrice" ? { createdFromPurchase: true } : {}),
    };
    const created = await db.appRecord.create({
      data: {
        resource: "items",
        businessId,
        firmId: firmId || null,
        title,
        payload: newPayload as Prisma.InputJsonValue,
        status: "ACTIVE",
      },
      select: { id: true, title: true, payload: true },
    });
    itemsByName.set(key, created);
  }
}
