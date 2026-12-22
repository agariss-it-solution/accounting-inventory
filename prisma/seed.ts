import { PrismaClient, MembershipRole, RecordStatus } from "@prisma/client";
import bcrypt from "bcryptjs";

const db = new PrismaClient();
const DEMO_EMAIL = "demo@vyaparflow.local";
const DEMO_BUSINESS = "Agariss Bill DeskDemo Business";
const today = new Date();
const iso = (date: Date) => date.toISOString().slice(0, 10);
const daysAgo = (days: number) => iso(new Date(today.getFullYear(), today.getMonth(), today.getDate() - days));

type Line = { name: string; qty: number; unit: string; price: number; discount: number; discountPercent: number; tax: number };
const line = (name: string, qty: number, price: number, tax = 0): Line => ({
  name, qty, unit: "PCS", price, tax, discount: 0, discountPercent: 0,
});
const total = (items: Line[]) => items.reduce((sum, item) => sum + item.qty * item.price * (1 + item.tax / 100), 0);

async function main() {
  const passwordHash = await bcrypt.hash("demo1234", 10);
  const user = await db.user.upsert({
    where: { email: DEMO_EMAIL },
    update: { name: "Demo Owner", passwordHash },
    create: { name: "Demo Owner", email: DEMO_EMAIL, passwordHash },
  });

  let business = await db.business.findFirst({ where: { name: DEMO_BUSINESS } });
  if (!business) {
    business = await db.business.create({
      data: { name: DEMO_BUSINESS, legalName: "Agariss Bill DeskDemo Business", gstin: "27ABCDE1234F1Z5" },
    });
  }
  await db.membership.upsert({
    where: { userId_businessId: { userId: user.id, businessId: business.id } },
    update: { role: MembershipRole.OWNER },
    create: { userId: user.id, businessId: business.id, role: MembershipRole.OWNER },
  });
  await db.appRecord.deleteMany({ where: { businessId: business.id } });
  await db.firm.deleteMany({ where: { businessId: business.id } });
  const firm = await db.firm.create({ data: { businessId: business.id, name: "Main Firm", gstin: "27ABCDE1234F1Z5", stateCode: "27" } });

  const base = { businessId: business.id, firmId: firm.id, status: RecordStatus.ACTIVE };
  const metadata = { createdByUserId: user.id, createdByName: user.name };
  const parties = [
    { title: "Aarav Traders", phone: "9876543210", type: "Customer", openingBalance: 0 },
    { title: "Meera Stores", phone: "9876543211", type: "Customer", openingBalance: 0 },
    { title: "Sharma Suppliers", phone: "9876543220", type: "Supplier", openingBalance: 0 },
    { title: "Galaxy Distributors", phone: "9876543221", type: "Supplier", openingBalance: 0 },
  ];
  const items = [
    { title: "T-Shirt", salePrice: 799, purchasePrice: 420, openingStock: 45 },
    { title: "Cotton Shirt", salePrice: 1199, purchasePrice: 680, openingStock: 32 },
    { title: "Blue Jeans", salePrice: 1599, purchasePrice: 900, openingStock: 24 },
  ];
  await db.appRecord.createMany({
    data: [
      ...parties.map((party) => ({ ...base, resource: "parties", title: party.title, payload: { ...party, ...metadata } })),
      ...items.map((item) => ({ ...base, resource: "items", title: item.title, payload: { ...item, unit: "PCS", status: "ACTIVE", ...metadata } })),
    ],
  });

  const purchaseItems = [line("T-Shirt", 40, 420, 5), line("Cotton Shirt", 25, 680, 5)];
  const saleItems = [line("T-Shirt", 3, 799, 5), line("Cotton Shirt", 2, 1199, 5)];
  const secondSaleItems = [line("Blue Jeans", 2, 1599, 5)];
  const purchaseTotal = total(purchaseItems);
  const saleTotal = total(saleItems);
  const secondSaleTotal = total(secondSaleItems);
  const records = [
    { resource: "purchase-bills", title: "PB-1001", payload: { kind: "purchase", invoiceNo: "PB-1001", party: "Sharma Suppliers", phone: "9876543220", date: daysAgo(12), items: purchaseItems, subTotal: purchaseTotal, total: purchaseTotal, paid: purchaseTotal, due: 0, paymentMode: "Cash", paymentStatus: "Paid" } },
    { resource: "sale-invoices", title: "SALE-1001", payload: { kind: "sale", invoiceNo: "SALE-1001", party: "Aarav Traders", phone: "9876543210", date: daysAgo(7), items: saleItems, subTotal: saleTotal, total: saleTotal, paid: saleTotal, due: 0, paymentMode: "Cash", paymentStatus: "Paid" } },
    { resource: "sale-invoices", title: "SALE-1002", payload: { kind: "sale", invoiceNo: "SALE-1002", party: "Meera Stores", phone: "9876543211", date: daysAgo(2), items: secondSaleItems, subTotal: secondSaleTotal, total: secondSaleTotal, paid: 0, due: secondSaleTotal, paymentMode: "Credit", paymentStatus: "Unpaid" } },
    { resource: "payment-in", title: "RCPT-1001", payload: { kind: "payment-in", invoiceNo: "RCPT-1001", party: "Aarav Traders", date: daysAgo(6), total: saleTotal, paid: saleTotal, due: 0, paymentMode: "Cash", paymentStatus: "Paid" } },
    { resource: "payment-out", title: "PAY-1001", payload: { kind: "payment-out", invoiceNo: "PAY-1001", party: "Sharma Suppliers", date: daysAgo(11), total: purchaseTotal, paid: purchaseTotal, due: 0, paymentMode: "Bank Transfer", paymentStatus: "Paid" } },
    { resource: "sale-orders", title: "SO-1001", payload: { kind: "sale-order", invoiceNo: "SO-1001", party: "Meera Stores", date: daysAgo(1), dueDate: iso(today), items: [line("T-Shirt", 5, 799, 5)], total: 4194.75, paid: 0, due: 4194.75, paymentStatus: "Open" } },
    { resource: "purchase-orders", title: "PO-1001", payload: { kind: "purchase-order", invoiceNo: "PO-1001", party: "Galaxy Distributors", date: daysAgo(1), dueDate: iso(today), items: [line("Blue Jeans", 20, 900, 5)], total: 18900, paid: 0, due: 18900, paymentStatus: "Open" } },
    { resource: "delivery-challans", title: "CH-1001", payload: { kind: "delivery-challan", invoiceNo: "CH-1001", party: "Aarav Traders", phone: "9876543210", date: iso(today), dueDate: iso(today), items: [line("T-Shirt", 4, 799, 5)], total: 3355.8, paid: 0, due: 3355.8, paymentStatus: "Open" } },
    { resource: "expenses", title: "Petrol", payload: { category: "Direct Expense", date: daysAgo(3), total: 1500, paid: 1500, due: 0, paymentMode: "Cash" } },
    { resource: "expenses", title: "Shop Rent", payload: { category: "Indirect Expense", date: daysAgo(5), total: 8000, paid: 8000, due: 0, paymentMode: "Bank Transfer" } },
  ];
  await db.appRecord.createMany({ data: records.map((record) => ({ ...base, resource: record.resource, title: record.title, payload: { ...record.payload, ...metadata } })) });
  console.log(`Seed completed for ${DEMO_EMAIL} (password: demo1234).`);
}

main().catch((error) => { console.error(error); process.exit(1); }).finally(async () => db.$disconnect());
