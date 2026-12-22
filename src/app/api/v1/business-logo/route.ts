import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { Prisma } from "@prisma/client";
import { currentUser, requireBusinessAccess, requireBusinessWriteAccess } from "@/lib/auth";
import { db } from "@/lib/db";

export const runtime = "nodejs";

const imageTypes: Record<string, string> = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/webp": ".webp",
  "image/gif": ".gif",
};
const maxLogoSize = 8 * 1024 * 1024;

async function removeOwnedLogo(url: string, businessId: string) {
  if (!url) return;
  let pathname: string;
  try {
    pathname = decodeURIComponent(new URL(url, "http://local").pathname);
  } catch {
    return;
  }
  const allowedPrefix = `/uploads/business-logos/${businessId}/`;
  if (!pathname.startsWith(allowedPrefix)) return;
  const logoRoot = path.resolve(process.cwd(), "public", "uploads", "business-logos", businessId);
  const filePath = path.resolve(process.cwd(), "public", pathname.replace(/^\/+/, ""));
  if (!filePath.startsWith(`${logoRoot}${path.sep}`)) return;
  await unlink(filePath).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== "ENOENT") throw error;
  });
}

async function findBusinessSettings(businessId: string) {
  return db.appRecord.findFirst({
    where: { businessId, resource: "settings", title: "Business Settings" },
    orderBy: { updatedAt: "desc" },
  });
}

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid upload form." }, { status: 400 });
  }
  const businessId = String(form.get("businessId") || "");
  const writeDenied = await requireBusinessWriteAccess(businessId);
  if (writeDenied) return writeDenied;
  const file = form.get("file");
  const previousLogoUrl = String(form.get("previousLogoUrl") || "");
  if (!businessId || !(await requireBusinessAccess(businessId)))
    return NextResponse.json({ error: "Business access denied" }, { status: 403 });
  if (!(file instanceof File))
    return NextResponse.json({ error: "Choose an image file." }, { status: 400 });
  const extension = imageTypes[file.type];
  if (!extension)
    return NextResponse.json({ error: "Use a PNG, JPG, WEBP, or GIF image." }, { status: 415 });
  if (file.size <= 0 || file.size > maxLogoSize)
    return NextResponse.json({ error: "Logo must be smaller than 8 MB." }, { status: 413 });

  const folder = path.join(process.cwd(), "public", "uploads", "business-logos", businessId);
  const filename = `${randomUUID()}${extension}`;
  const logoUrl = `/uploads/business-logos/${businessId}/${filename}`;
  const filePath = path.join(folder, filename);
  await mkdir(folder, { recursive: true });
  await writeFile(filePath, Buffer.from(await file.arrayBuffer()));

  try {
    const setting = await findBusinessSettings(businessId);
    const payload = (
      setting?.payload && typeof setting.payload === "object" && !Array.isArray(setting.payload)
        ? setting.payload
        : {}
    ) as Record<string, unknown>;
    const nextPayload = { ...payload, printLogoData: logoUrl };
    if (setting) {
      await db.appRecord.update({
        where: { id: setting.id },
        data: { payload: nextPayload as Prisma.InputJsonValue },
      });
    } else {
      await db.appRecord.create({
        data: {
          businessId,
          firmId: null,
          resource: "settings",
          title: "Business Settings",
          payload: nextPayload as Prisma.InputJsonValue,
        },
      });
    }
  } catch {
    await unlink(filePath).catch(() => undefined);
    return NextResponse.json({ error: "Could not save the uploaded logo." }, { status: 500 });
  }

  try {
    await removeOwnedLogo(previousLogoUrl, businessId);
  } catch (error) {
    console.error("Could not remove replaced business logo", error);
  }
  return NextResponse.json({ data: { logoUrl } });
}

export async function DELETE(request: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  let body: { businessId?: unknown; previousLogoUrl?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const businessId = String(body.businessId || "");
  const writeDenied = await requireBusinessWriteAccess(businessId);
  if (writeDenied) return writeDenied;
  if (!businessId || !(await requireBusinessAccess(businessId)))
    return NextResponse.json({ error: "Business access denied" }, { status: 403 });
  const setting = await findBusinessSettings(businessId);
  if (setting) {
    const payload = (
      setting.payload && typeof setting.payload === "object" && !Array.isArray(setting.payload)
        ? setting.payload
        : {}
    ) as Record<string, unknown>;
    await db.appRecord.update({
      where: { id: setting.id },
      data: { payload: { ...payload, printLogoData: "" } as Prisma.InputJsonValue },
    });
  }
  try {
    await removeOwnedLogo(String(body.previousLogoUrl || ""), businessId);
  } catch (error) {
    console.error("Could not remove business logo", error);
  }
  return NextResponse.json({ data: { removed: true } });
}
