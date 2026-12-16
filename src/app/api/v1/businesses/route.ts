import { NextResponse } from "next/server";
import { currentUser, requireBusinessWriteAccess } from "@/lib/auth";
import { isSuperAdminEmail } from "@/lib/saas";
import { db } from "@/lib/db";

export async function GET(request: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  if (new URL(request.url).searchParams.get("minimal") === "1") {
    const memberships = await db.membership.findMany({
      where: { userId: user.id },
      select: {
        role: true,
        business: {
          select: { id: true, name: true, firms: { select: { id: true } } },
        },
      },
    });
    return NextResponse.json({
      data: memberships.map((m) => ({ ...m.business, role: m.role })),
      isSuperAdmin: isSuperAdminEmail(user.email),
    });
  }
  const memberships = await db.membership.findMany({
    where: { userId: user.id },
    include: { business: { include: { firms: true } } },
  });
  return NextResponse.json({
    data: memberships.map((m) => ({ ...m.business, role: m.role })),
    isSuperAdmin: isSuperAdminEmail(user.email),
  });
}

export async function PUT(req: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

  try {
    const body = await req.json();
    const { businessId, name, legalName, gstin, firms } = body;

    if (!businessId) {
      return NextResponse.json({ error: "Business ID required" }, { status: 400 });
    }

    if (!name) {
      return NextResponse.json({ error: "Business name required" }, { status: 400 });
    }

    const writeDenied = await requireBusinessWriteAccess(businessId);
    if (writeDenied) return writeDenied;

    // Verify user has access to this business
    const membership = await db.membership.findUnique({
      where: { userId_businessId: { userId: user.id, businessId } },
    });

    if (!membership) {
      return NextResponse.json({ error: "Business access denied" }, { status: 403 });
    }

    if (Array.isArray(firms) && firms.some((firm) => !firm?.id)) {
      const existingFirmCount = await db.firm.count({ where: { businessId } });
      if (existingFirmCount > 0) {
        return NextResponse.json(
          { error: "This workspace supports one firm only." },
          { status: 409 },
        );
      }
    }

    // Update the business name
    const updatedBusiness = await db.$transaction(async (tx) => {
      const updated = await tx.business.update({
        where: { id: businessId },
        data: {
          name,
          ...(legalName !== undefined ? { legalName: legalName || null } : {}),
          ...(gstin !== undefined ? { gstin: gstin || null } : {}),
        },
      });
      if (Array.isArray(firms)) {
        for (const firm of firms) {
          const firmName =
            typeof firm.name === "string" && firm.name.trim() ? firm.name.trim() : name;
          const data = {
            name: firmName,
            gstin: typeof firm.gstin === "string" && firm.gstin.trim() ? firm.gstin.trim() : null,
            stateCode:
              typeof firm.stateCode === "string" && firm.stateCode.trim()
                ? firm.stateCode.trim()
                : null,
          };
          if (typeof firm.id === "string" && firm.id) {
            await tx.firm.updateMany({ where: { id: firm.id, businessId }, data });
          } else {
            await tx.firm.create({ data: { ...data, businessId } });
          }
        }
      }
      return {
        ...updated,
        firms: await tx.firm.findMany({ where: { businessId }, orderBy: { createdAt: "asc" } }),
      };
    });

    return NextResponse.json({ data: updatedBusiness });
  } catch (error) {
    console.error("Failed to update business:", error);
    return NextResponse.json({ error: "Failed to update business" }, { status: 500 });
  }
}
