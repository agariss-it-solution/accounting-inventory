"use client";
import CustomSelect from "@/components/ui/CustomSelect";

import { useRef, useState } from "react";

type Firm = { id: string; name: string; gstin?: string | null };
type Business = { id: string; name: string; gstin?: string | null; firms?: Firm[] };
type Props = { business: Business | null; settings: Record<string, unknown>; setValue: (key: string, value: unknown) => void };

const layouts = ["Tally Theme", "Landscape Theme 1", "Landscape Theme 2", "GST Theme 1"];
const colors = ["#202b38", "#47698c", "#16804a", "#a33636", "#6b5b95"];

function SettingToggle({ checked, onChange, label }: { checked: boolean; onChange: (value: boolean) => void; label: string }) {
  return <label className="flex min-h-9 items-center gap-2.5 text-[13px] text-[#202b38]"><input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} className="h-[18px] w-[18px] accent-[#47698c]" />{label}</label>;
}

function Field({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string }) {
  return <label className="block min-w-0 text-[12px] text-[#64748b]">{label}<input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} className="mt-1 h-10 w-full rounded border border-[#dce2ea] bg-white px-3 text-[13px] text-[#202b38] outline-none focus:border-[#47698c]" /></label>;
}

function InvoicePreviewMarkup({ layout, name, phone, gstin, address, email, logo, showName, showLogo, showAddress, showEmail, showPhone, showGstin }: {
  layout: string; name: string; phone: string; gstin: string; address: string; email: string; logo: string;
  showName: boolean; showLogo: boolean; showAddress: boolean; showEmail: boolean; showPhone: boolean; showGstin: boolean;
}) {
  const isTheme1 = layout === "Landscape Theme 1";
  const isTheme2 = layout === "Landscape Theme 2";
  const isGst = layout === "GST Theme 1";
  const company = <div className="flex min-w-0 items-center gap-2">{showLogo && logo && <img src={logo} alt="Company logo" className="h-12 w-16 object-contain" />}<div className="min-w-0"><h3 className="m-0 truncate text-[1.55em] font-bold">{showName ? name : ""}</h3>{showPhone && phone && <div>Phone: {phone}</div>}{showGstin && gstin && <div>GSTIN: {gstin}</div>}{showAddress && address && <div className="truncate">{address}</div>}{showEmail && email && <div className="truncate">{email}</div>}</div></div>;
  const invoiceDetails = <div className="space-y-1"><b>Invoice Details:</b><div>Invoice No.: Inv. 101</div><div>Date: 02-07-2019</div><div>Time: 12:30 PM</div><div>Due Date: 17-07-2019</div></div>;
  const billTo = <div><b>Bill To:</b><p className="my-2 font-semibold">Classic enterprises</p>{showAddress && <p className="my-1">Plot No. 1, Shop No. 8, Koramangala, Bangalore, 560034</p>}<p className="my-1">Contact No.: 8888888888</p></div>;
  const shipTo = <div><b>{isTheme1 ? "Shipping To" : "Ship To:"}</b><p className="my-2">Mehta Textiles, Marathahalli Road, Bangalore, Karnataka, 560034</p></div>;
  const itemTable = <table className="w-full border-collapse text-[0.88em]"><thead><tr className="bg-[#eeeeee]">{["#", "Item name", "HSC/SAC", "Quantity", "Price/unit", "Discount", "GST", "Amount"].map((cell) => <th key={cell} className="border border-current p-1 text-left">{cell}</th>)}</tr></thead><tbody>{[["1", "ITEM 1", "1234", "1+1", "₹ 10.00", "₹ 0.10 (1%)", "₹ 0.50 (5%)", "₹ 10.40"], ["2", "ITEM 2", "6325", "1", "₹ 30.00", "₹ 0.00 (0%)", "₹ 5.40 (18%)", "₹ 35.40"]].map((row) => <tr key={row[0]}>{row.map((cell, index) => <td key={index} className="border border-current p-1">{cell}</td>)}</tr>)}<tr className="bg-[#eeeeee] font-bold"><td colSpan={3} className="border border-current p-1">TOTAL</td><td className="border border-current p-1">2 + 1</td><td colSpan={3} className="border border-current p-1 text-right">₹ 5.90</td><td className="border border-current p-1">₹ 45.80</td></tr></tbody></table>;
  const totals = <div className="space-y-1"><div className="flex justify-between border-b border-current py-1"><span>Sub Total</span><span>₹ 45.80</span></div><div className="flex justify-between border-b border-current py-1"><span>Discount (12%)</span><span>₹ 5.50</span></div><div className="flex justify-between border-b border-current py-1"><span>Tax (5%)</span><span>₹ 2.02</span></div><div className="flex justify-between border-b border-current py-1"><span>TCS (1%)</span><span>₹ 0.42</span></div><div className="flex justify-between py-1 font-bold"><span>Total</span><span>₹ 42.32</span></div><div className="border-t border-current pt-1">Invoice Amount in Words<br /><b>Forty Two Rupees and Thirty Two Paise only</b></div></div>;
  const taxSummary = <div><b>Tax Summary</b><table className="mt-2 w-full border-collapse text-[0.82em]"><thead><tr>{["HSN/SAC", "Taxable amount", "CGST", "SGST", "Total Tax"].map((heading) => <th key={heading} className="border border-current p-1">{heading}</th>)}</tr></thead><tbody><tr>{["1234", "₹ 50.20", "₹ 1.26", "₹ 1.26", "₹ 2.52"].map((cell, index) => <td key={index} className="border border-current p-1">{cell}</td>)}</tr><tr>{["6325", "₹ 30.00", "₹ 2.70", "₹ 2.70", "₹ 5.40"].map((cell, index) => <td key={index} className="border border-current p-1">{cell}</td>)}</tr><tr className="font-bold">{["Total", "₹ 80.20", "₹ 3.96", "₹ 3.96", "₹ 9.92"].map((cell, index) => <td key={index} className="border border-current p-1">{cell}</td>)}</tr></tbody></table></div>;
  const bank = <div><b>Bank Details:</b><p className="my-2">Bank Name: 123123123123<br />Bank Account No.: 12312312312<br />Bank IFSC code: 123123123</p></div>;
  const footer = <div className="grid grid-cols-2 border border-current text-[0.9em]"><div className="border-r border-current p-2"><b>Description:</b><p>Sale Description</p>{bank}</div><div className="p-2"><b>Terms &amp; Conditions:</b><p>Thanks for doing business with us!</p><div className="mt-6 text-right">For: {name || "Company"}<br /><br />Authorized Signatory</div></div></div>;

  if (isGst) return <>
    <header className="flex items-center justify-between border-b border-current pb-2">{company}</header>
    <h2 className="my-2 text-center text-[1.5em] font-bold" style={{ color: "#9388da" }}>Sale</h2>
    <div className="mb-2 grid grid-cols-3 gap-3">{billTo}{shipTo}<div className="text-right">{invoiceDetails}</div></div>
    {itemTable}
    <div className="mt-2 grid grid-cols-[1fr_300px] gap-4 border-x border-b border-current p-2"><div><b>Description</b><p>Sale Description</p><b>Terms and Conditions</b><p>Thanks for doing business with us!</p></div>{totals}</div>
    <div className="mt-2 grid grid-cols-[1fr_230px] gap-3 border border-current p-2">{bank}<div className="self-end text-right">For: {name || "Company"}<br /><br />Authorized Signatory</div></div>
  </>;

  if (isTheme2) return <>
    <h2 className="mb-1 border border-current py-1 text-center text-[1.2em] font-bold">Tax Invoice</h2>
    <header className="grid grid-cols-[1fr_260px] border border-current"> <div className="p-2">{company}</div><div className="border-l border-current p-2">{invoiceDetails}</div></header>
    <div className="mb-2 grid grid-cols-2 border-x border-b border-current"><div className="border-r border-current p-2">{billTo}</div><div className="p-2">{shipTo}</div></div>
    {itemTable}<div className="mt-2 grid grid-cols-[1fr_240px] border-x border-b border-current"><div className="p-2">{taxSummary}</div><div className="border-l border-current p-2">{totals}</div></div>
    <div className="mt-2">{footer}</div>
  </>;

  if (isTheme1) return <>
    <h2 className="mb-1 border border-current py-1 text-center text-[1.2em] font-bold">Tax Invoice</h2>
    <header className="grid grid-cols-[1fr_260px] border border-current"><div className="p-2">{company}</div><div className="border-l border-current p-2">{invoiceDetails}</div></header>
    <div className="mb-2 grid grid-cols-2 border-x border-b border-current"><div className="border-r border-current p-2">{billTo}</div><div className="p-2">{shipTo}</div></div>
    {itemTable}<div className="mt-1 grid grid-cols-4 border-x border-b border-current bg-[#eeeeee] text-[0.82em]">{[["Sub Total", "₹ 45.80"], ["Discount", "₹ 5.50"], ["Tax", "₹ 2.02"], ["Total", "₹ 42.32"], ["Received", "₹ 12.00"], ["Balance", "₹ 30.32"], ["Current Balance", "₹ 1,24,097.11"], ["You Saved", "₹ 111.60"]].map(([label, amount]) => <div key={label} className="flex justify-between border-r border-current p-1"><span>{label}</span><b>{amount}</b></div>)}</div>
    <div className="mt-1 grid grid-cols-[1fr_250px] border-x border-b border-current"><div className="p-2">{taxSummary}</div><div className="border-l border-current p-2">{bank}</div></div>
    <div className="mt-2 grid grid-cols-3 border border-current text-[0.86em]"><div className="border-r border-current p-2"><b>Description:</b><p>Sale Description</p></div><div className="border-r border-current p-2"><b>Terms &amp; Conditions:</b><p>Thanks for doing business with us!</p></div><div className="p-2 text-right">For: {name || "Company"}<br /><br />Authorized Signatory</div></div>
  </>;

  return <>
    <h2 className="mb-1 text-center text-[1.4em] font-bold">Tax Invoice</h2>
    <header className="flex min-h-[72px] items-center gap-2 border border-current p-2">{company}</header>
    <div className="grid grid-cols-2 border-x border-t border-current"><div className="border-b border-r border-current p-2">{billTo}</div><div className="border-b border-current p-2">{invoiceDetails}</div><div className="col-span-2 border-b border-current p-2">{shipTo}</div></div>
    {itemTable}<div className="mt-2 grid grid-cols-[1fr_250px] border border-current"><div className="p-2">{taxSummary}</div><div className="border-l border-current p-2">{totals}</div></div><div className="mt-2">{footer}</div>
  </>;
}

const thermalThemes = ["Theme 1", "Theme 2", "Theme 3", "Theme 4"];

function ThermalSettingsPanel({ settings, setValue }: Props) {
  const theme = String(settings.thermalTheme || "Theme 1");
  const paperSize = String(settings.thermalPaperSize || "3 Inch");
  const customChars = Number(settings.thermalCustomChars || 48);
  const toggle = (key: string, label: string, fallback = true) => <SettingToggle checked={Boolean(settings[key] ?? fallback)} onChange={(value) => setValue(key, value)} label={label} />;
  const groups: [string, string, boolean?][][] = [
    [["thermalShowSno", "S.No"], ["thermalShowHsn", "HSN/SAC Code"], ["thermalShowUom", "Units of Measurement"], ["thermalShowMrp", "MRP"], ["thermalShowDescription", "Description"]],
    [["thermalShowBatch", "Batch No."], ["thermalShowExpiry", "Exp. Date"], ["thermalShowMfg", "Mfg. Date"], ["thermalShowSize", "Size"], ["thermalShowModel", "Model No."], ["thermalShowSerial", "Serial No."]],
    [["thermalShowQuantity", "Total Item Quantity"], ["thermalShowDecimals", "Amount with Decimal"], ["thermalShowReceived", "Received Amount"], ["thermalShowBalance", "Balance Amount"], ["thermalShowCurrentBalance", "Current Balance of Party", false], ["thermalShowTaxDetails", "Tax Details"], ["thermalShowYouSaved", "You Saved"], ["thermalGroupAmounts", "Print Amount with Grouping"]],
    [["thermalPrintDescription", "Print Description"], ["thermalPrintTerms", "Print Terms and Conditions"]],
  ];
  return <div className="space-y-5 pb-8">
    <div className="mt-2 border-b-2 border-[#f0195b] py-2 text-[11px] font-semibold text-[#47698c]">CHANGE LAYOUT</div>
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{thermalThemes.map((item, index) => <button type="button" key={item} onClick={() => setValue("thermalTheme", item)} className={`flex min-h-[96px] flex-col items-center justify-center gap-2 px-2 py-2 text-center text-[10px] ${theme === item ? "bg-[#dce2ea] text-[#17263c]" : "bg-white hover:bg-slate-50"}`}><span className="flex h-[52px] w-[54px] flex-col gap-1 border border-[#d6d9de] bg-[#f3f5f8] p-1.5">{Array.from({ length: index + 2 }, (_, row) => <span key={row} className={`block h-1 border border-[#b9bec7] ${row === 0 ? "w-3/4 self-center" : "w-full"}`} />)}</span>{item}</button>)}</div>
    <SettingToggle checked={Boolean(settings.makeThermalPrinterDefault ?? false)} onChange={(value) => setValue("makeThermalPrinterDefault", value)} label="Make Thermal Printer Default" />
    <div className="flex flex-wrap items-center gap-3"><span className="text-[13px] text-[#202b38]">Page Size</span><div className="flex overflow-hidden rounded border border-[#dce2ea] bg-white">{[["2 Inch", "58mm"], ["3 Inch", "68mm"], ["4 Inch", "88mm"], ["Custom", "Chars"]].map(([size, mm]) => <button type="button" key={size} onClick={() => setValue("thermalPaperSize", size)} className={`min-w-[58px] border-r border-[#dce2e9] px-2 py-2 text-[12px] last:border-0 ${paperSize === size ? "bg-[#47698c] font-semibold text-white" : "text-[#53647b] hover:bg-slate-50"}`}>{size}<span className="block text-[10px] opacity-80">{size === "Custom" ? `${customChars} ${mm}` : mm}</span></button>)}</div>{paperSize === "Custom" && <input aria-label="Custom paper width in characters" type="number" min="24" max="96" value={customChars} onChange={(event) => setValue("thermalCustomChars", Number(event.target.value))} className="h-9 w-20 rounded border border-[#dce2ea] px-2 text-sm" />}</div>
    <div className="grid grid-cols-1 gap-2 border-y border-[#dce2ea] py-4 sm:grid-cols-2"><label className="text-[12px] text-[#263445]">Printing Type<CustomSelect value={String(settings.thermalPrintMode || "Text Printing")} onChange={(event) => setValue("thermalPrintMode", event.target.value)} className="ml-2 h-9 rounded border border-[#dce2ea] bg-white px-3 text-[13px]"><option>Text Printing</option><option>Image Printing</option></CustomSelect></label>{toggle("thermalBoldText", "Use Text Styling (Bold)")}{toggle("thermalAutoCut", "Auto Cut Paper After Printing", false)}{toggle("thermalOpenCashDrawer", "Open Cash Drawer After Printing", false)}<label className="flex items-center gap-2 text-[12px] text-[#263445]">Extra lines at the end<input type="number" min="0" max="20" value={Number(settings.thermalExtraLines ?? 0)} onChange={(event) => setValue("thermalExtraLines", Number(event.target.value))} className="h-8 w-16 rounded border border-[#dce2ea] px-2" /></label><label className="flex items-center gap-2 text-[12px] text-[#263445]">Number of copies<input type="number" min="1" max="20" value={Number(settings.thermalCopies ?? 1)} onChange={(event) => setValue("thermalCopies", Number(event.target.value))} className="h-8 w-16 rounded border border-[#dce2ea] px-2" /></label></div>
    <section><h2 className="mb-2 border-b border-[#dce2ea] pb-2 text-[15px] font-semibold text-[#171717]">Print Company Info / Header</h2><div className="grid grid-cols-1 gap-x-5 sm:grid-cols-2">{toggle("printCompanyName", "Company Name")}{toggle("printLogo", "Company Logo")}{toggle("printAddressEnabled", "Address")}{toggle("printEmailEnabled", "Email")}{toggle("printPhoneEnabled", "Phone Number")}{toggle("printGstinEnabled", "GSTIN on Sale")}</div></section>
    <section><h2 className="mb-2 border-b border-[#dce2ea] pb-2 text-[15px] font-semibold text-[#171717]">Item Table</h2>{groups[0].map(([key, label]) => <div key={key}>{toggle(key, label)}</div>)}<h3 className="mb-1 mt-3 text-[13px] font-semibold text-[#202b38]">Additional Item Details</h3>{groups[1].map(([key, label]) => <div key={key}>{toggle(key, label)}</div>)}</section>
    <section><h2 className="mb-2 border-b border-[#dce2ea] pb-2 text-[15px] font-semibold text-[#171717]">Totals &amp; Taxes</h2>{groups[2].map(([key, label, fallback]) => <div key={key}>{toggle(key, label, fallback ?? true)}</div>)}<label className="mt-2 flex items-center gap-3 text-[12px] text-[#263445]">Amount in Words<CustomSelect value={String(settings.thermalAmountWords || "Indian")} onChange={(event) => setValue("thermalAmountWords", event.target.value)} className="h-9 rounded border border-[#dce2ea] bg-white px-3"><option>Indian</option><option>International</option></CustomSelect></label></section>
    <section><h2 className="mb-2 border-b border-[#dce2ea] pb-2 text-[15px] font-semibold text-[#171717]">Footer</h2>{groups[3].map(([key, label]) => <div key={key}>{toggle(key, label)}</div>)}</section>
    <section><h2 className="mb-2 border-b border-[#dce2ea] pb-2 text-[15px] font-semibold text-[#171717]">Vyapar Printer Setup</h2><div className="flex flex-wrap gap-2">{["2 Inch (VYPRTP2001)", "3 Inch (VYPRTP3001)", "2 Inch (VYPRTP2002)"].map((model) => <button type="button" key={model} onClick={() => setValue("thermalSetupModel", model)} className={`rounded-full border border-rose-400 px-4 py-2 text-[12px] ${settings.thermalSetupModel === model ? "bg-rose-100 text-rose-700" : "text-rose-600 hover:bg-rose-50"}`}>{model} · Quick Setup ↓</button>)}</div><p className="mt-2 text-[11px] text-[#64748b]">Select your printer model to save its setup choice.</p></section>
  </div>;
}

function ThermalReceiptPreview({ settings, name, phone, gstin, logo, paperSize, customChars }: { settings: Record<string, unknown>; name: string; phone: string; gstin: string; logo: string; paperSize: string; customChars: number }) {
  const theme = String(settings.thermalTheme || "Theme 1");
  const width = paperSize === "2 Inch" ? 220 : paperSize === "4 Inch" ? 340 : paperSize === "Custom" ? Math.min(360, Math.max(190, customChars * 6)) : 280;
  const dash = theme === "Theme 2" ? "border-solid" : "border-dashed";
  const receiptText = String(settings.thermalPrintMode || "Text Printing") === "Text Printing" ? "font-mono" : "font-sans";
  return <div className={`mx-auto min-h-[630px] border border-[#e7d5d5] bg-white px-3 py-4 text-[10px] leading-[1.45] text-[#162b55] shadow-sm ${receiptText}`} style={{ width: `${width}px`, fontWeight: settings.thermalBoldText ? 700 : 400 }}>
    <div className={`border-b ${dash} border-[#27344c] pb-2 text-center`}>{Boolean(settings.printLogo ?? true) && logo && <img src={logo} alt="Company logo" className="mx-auto mb-1 h-8 max-w-16 object-contain" />}{Boolean(settings.printCompanyName ?? true) && <b className="block text-[12px]">{name}</b>}{Boolean(settings.printPhoneEnabled ?? true) && phone && <span>Ph.No.: {phone}</span>}{Boolean(settings.printGstinEnabled ?? true) && gstin && <div>GSTIN: {gstin}</div>}</div>
    <div className={`my-2 border-b ${dash} border-[#27344c] pb-2 ${theme === "Theme 3" ? "flex justify-between text-left" : "text-center"}`}><b>{theme === "Theme 4" ? "SALE" : "Tax Invoice"}</b><div className="flex justify-between"><span>Invoice No.: Inv12345</span><span>Date: 07/12/2026</span></div></div>
    <div className={`border-b ${dash} border-[#27344c] pb-2 ${theme === "Theme 2" ? "grid grid-cols-2 gap-2" : "text-center"}`}><b>Vyapar tech solutions (Sample Party Name)</b><div>Ph. No.: +91-9333911911</div><div className="mt-2 text-left"><b>Bill To:</b><br />Sarjapur Road, Bangalore<br />Place of Supply: Karnataka</div></div>
    <div className={`grid grid-cols-[18px_1fr_auto_auto] gap-1 border-b ${dash} border-[#27344c] py-2 font-semibold`}><span>#</span><span>{theme === "Theme 2" ? "Name" : "Item Name (HSN)"}<br />Qty · Description</span><span>Price</span><span>Amount</span></div>
    {[{ no: 1, name: "Britannia Chocolate Cake", qty: "100 + 0Box", price: "100.00", amount: "10,000.00", desc: "Britannia Chocolate Cake description" }, { no: 2, name: "Cadbury Chocolate", qty: "50 + 1Pcs", price: "150.00", amount: "7,500.00", desc: "Cadbury cake description" }].map((item) => <div key={item.no} className={`grid grid-cols-[18px_1fr_auto_auto] gap-1 border-b ${dash} border-[#27344c] py-2`}><span>{settings.thermalShowSno !== false ? item.no : ""}</span><div><b>{item.name}</b><br />{Boolean(settings.thermalShowQuantity ?? true) && item.qty}<br />{Boolean(settings.thermalShowDescription ?? true) && <i>{item.desc}</i>}{Boolean(settings.thermalShowHsn ?? true) && <div>HSN: 12345678</div>}{Boolean(settings.thermalShowMrp ?? true) && <div>MRP: 100.00</div>}{Boolean(settings.thermalShowUom ?? true) && <div>Unit: Pcs</div>}{Boolean(settings.thermalShowBatch ?? true) && <div>Batch No: N1234</div>}{Boolean(settings.thermalShowExpiry ?? true) && <div>Exp. Date: 12/2027</div>}{Boolean(settings.thermalShowMfg ?? true) && <div>Mfg. Date: 07/12/2026</div>}{Boolean(settings.thermalShowSize ?? true) && <div>Size: Med/32</div>}{Boolean(settings.thermalShowModel ?? true) && <div>Model No: A12345</div>}{Boolean(settings.thermalShowSerial ?? true) && <div>Serial No: SN123456</div>}<div className="mt-1 text-right">Disc.(1%)<br /><span className="font-semibold">Final amount</span></div></div><span>{item.price}</span><span>{item.amount}</span></div>)}
    <div className={`border-b ${dash} border-[#27344c] py-2 text-right`}>{[["Qty", "150 + 1"], ["Disc.(0%)", "-500.00"], ["Tax(0%)", "500.00"], ["Total Disc.", "-1,350.00"], ["Total", "20,000.00"], ["Received", "20,000.00"], ["Balance", "0.00"], ["Current Balance", "1,24,097.11"], ["You Saved", "1,350.00"]].filter(([label]) => label === "Qty" ? settings.thermalShowQuantity !== false : label === "Tax(0%)" ? settings.thermalShowTaxDetails !== false : label === "Received" ? settings.thermalShowReceived !== false : label === "Balance" ? settings.thermalShowBalance !== false : label === "Current Balance" ? settings.thermalShowCurrentBalance === true : label === "You Saved" ? settings.thermalShowYouSaved !== false : true).map(([label, value]) => <div key={label} className="flex justify-between"><span>{label}</span><b>{value}</b></div>)}{Boolean(settings.thermalShowDecimals ?? true) && <div>Amount format: 20,000.00</div>}{Boolean(settings.thermalAmountWords) && <div className="pt-1">Amount in words ({String(settings.thermalAmountWords)}): Twenty Thousand Rupees Only</div>}</div>
    <div className={`border-b ${dash} border-[#27344c] py-2 text-center`}><b>Bank Details</b><p className="my-1 text-left">Bank Name: BANK OF BARODA<br />Account Holder: agariss<br />Account No.: 09876543234567<br />IFSC Code: BARB0BUDHNAM</p></div>
    {(Boolean(settings.thermalPrintDescription ?? true) || Boolean(settings.thermalPrintTerms ?? true)) && <div className="border-b border-dashed border-[#27344c] py-2 text-center">{Boolean(settings.thermalPrintDescription ?? true) && <div>Description</div>}{Boolean(settings.thermalPrintTerms ?? true) && <div>Terms and Conditions</div>}</div>}
    <div className="pt-2 text-center">Balance to be paid in 3 days<br />{Array.from({ length: Math.min(10, Math.max(0, Number(settings.thermalExtraLines ?? 0))) }, (_, index) => <br key={index} />)}</div>
  </div>;
}

export default function PrintSettingsPanel({ business, settings, setValue }: Props) {
  const logoInput = useRef<HTMLInputElement>(null);
  const [logoBusy, setLogoBusy] = useState(false);
  const [logoError, setLogoError] = useState("");
  const printer = String(settings.printPrinterType || "Regular Printer");
  const subTab = String(settings.printSubTab || "Change Layout");
  const layout = String(settings.printLayout || "Tally Theme");
  const color = String(settings.printThemeColor || colors[0]);
  const name = String(settings.printCompanyNameText ?? business?.name ?? "");
  const phone = String(settings.printPhoneText || "");
  const gstin = String(settings.printGstinText ?? business?.gstin ?? business?.firms?.[0]?.gstin ?? "");
  const address = String(settings.printAddressText || "");
  const email = String(settings.printEmailText || "");
  const logo = String(settings.printLogoData || "");
  const paperSize = String(settings.printPaperSize || "A4");
  const orientation = String(settings.printOrientation || "Portrait");
  const nameSize = String(settings.printCompanyNameSize || "Large");
  const invoiceSize = String(settings.printInvoiceTextSize || "Medium");
  const thermal = printer === "Thermal Printer";
  const thermalPaperSize = String(settings.thermalPaperSize || "3 Inch");
  const thermalCustomChars = Number(settings.thermalCustomChars || 48);

  function toggle(key: string, fallback: boolean, label: string) {
    return <SettingToggle checked={Boolean(settings[key] ?? fallback)} onChange={(value) => setValue(key, value)} label={label} />;
  }

  async function uploadLogo(file: File) {
    if (!business?.id) { setLogoError("Business information is not ready yet."); return; }
    if (!file.type.startsWith("image/")) { setLogoError("Select an image file for the logo."); return; }
    setLogoBusy(true);
    setLogoError("");
    try {
      const form = new FormData();
      form.set("businessId", business.id);
      form.set("file", file);
      form.set("previousLogoUrl", logo);
      const response = await fetch("/api/v1/business-logo", { method: "POST", body: form });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Logo upload failed.");
      setValue("printLogoData", String(result.data.logoUrl));
    } catch (cause) {
      setLogoError(cause instanceof Error ? cause.message : "Logo upload failed.");
    } finally {
      setLogoBusy(false);
      if (logoInput.current) logoInput.current.value = "";
    }
  }

  async function removeLogo() {
    if (!business?.id) return;
    setLogoBusy(true);
    setLogoError("");
    try {
      const response = await fetch("/api/v1/business-logo", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ businessId: business.id, previousLogoUrl: logo }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Logo removal failed.");
      setValue("printLogoData", "");
    } catch (cause) {
      setLogoError(cause instanceof Error ? cause.message : "Logo removal failed.");
    } finally { setLogoBusy(false); }
  }

  return <div className="grid min-h-full grid-cols-1 gap-4 xl:grid-cols-[minmax(490px,0.95fr)_minmax(540px,1.2fr)]">
    <section className="min-w-0 overflow-auto pr-1">
      <div className="sticky top-[-20px] z-10 flex border-b border-[#dce2ea] bg-[#f8f8f8]">
        {["Regular Printer", "Thermal Printer"].map((type) => <button type="button" key={type} onClick={() => setValue("printPrinterType", type)} className={`h-12 border-b-2 px-4 text-[14px] font-semibold ${printer === type ? "border-[#47698c] text-[#47698c]" : "border-transparent text-[#263445] hover:text-[#47698c]"}`}>{type.toUpperCase()}</button>)}
      </div>
      {!thermal && <div className="mt-2 flex border-b border-[#dce2ea]">
        {["Change Layout", "Change Colors"].map((tab) => <button type="button" key={tab} onClick={() => setValue("printSubTab", tab)} className={`h-9 min-w-40 border-b-2 px-3 text-left text-[11px] font-semibold ${subTab === tab ? "border-[#f0195b] text-[#47698c]" : "border-transparent text-[#53647b]"}`}>{tab.toUpperCase()}</button>)}
      </div>}
      {thermal ? <ThermalSettingsPanel business={business} settings={settings} setValue={setValue} /> : subTab === "Change Layout" ? <>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {layouts.map((item, index) => <button type="button" key={item} onClick={() => setValue("printLayout", item)} className={`flex min-h-[96px] flex-col items-center justify-center gap-2 px-2 py-2 text-center text-[10px] ${layout === item ? "bg-[#dce2ea] text-[#17263c]" : "bg-white hover:bg-slate-50"}`}><span className="flex h-[52px] w-[54px] flex-col gap-1 border border-[#d6d9de] bg-[#f3f5f8] p-1.5">{Array.from({ length: index === 3 ? 4 : 5 }, (_, row) => <span key={row} className={`block h-1 border border-[#b9bec7] ${row === 0 ? "w-3/4 self-center" : row === 3 && index === 3 ? "ml-auto w-1/3" : "w-full"}`} />)}</span>{item}</button>)}
        </div>
        <h2 className="mb-3 mt-7 border-b border-[#dce2ea] pb-3 text-[15px] font-semibold text-[#171717]">Print Company Info / Header</h2>
        <div className="space-y-2">
          {toggle("makeRegularPrinterDefault", true, "Make Regular Printer Default")}
          {toggle("printRepeatHeader", true, "Print repeat header in all pages")}
          <div className="grid grid-cols-[20px_minmax(0,1fr)_auto] items-end gap-2">{toggle("printCompanyName", true, "Company Name")}</div>
          <div className="ml-[26px] max-w-sm"><Field label="Company Name" value={name} onChange={(value) => setValue("printCompanyNameText", value)} /></div>
          <div className="flex items-center gap-2">{toggle("printLogo", true, "Company Logo")}{logo ? <span className="text-xs text-emerald-700">Selected</span> : null}<button type="button" disabled={logoBusy} onClick={() => logoInput.current?.click()} className="text-[12px] text-[#47698c] hover:underline disabled:opacity-50">{logoBusy ? "Uploading…" : "(Upload / Change)"}</button><input ref={logoInput} type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; if (file) void uploadLogo(file); }} /></div>
          {logoError && <p className="ml-[26px] text-xs text-rose-600">{logoError}</p>}
          {logo && <div className="ml-[26px] flex items-center gap-3"><img src={logo} alt="Company logo preview" className="h-10 w-16 rounded border object-contain" /><button type="button" disabled={logoBusy} onClick={() => void removeLogo()} className="text-xs text-rose-600 disabled:opacity-50">Remove logo</button></div>}
          <div className="ml-[26px] space-y-2">
            <SettingToggle checked={Boolean(settings.printAddressEnabled ?? true)} onChange={(value) => setValue("printAddressEnabled", value)} label="Address" /><Field label="Address" value={address} onChange={(value) => setValue("printAddressText", value)} placeholder="Enter business address" />
            <SettingToggle checked={Boolean(settings.printEmailEnabled ?? true)} onChange={(value) => setValue("printEmailEnabled", value)} label="Email" /><Field label="Email" value={email} onChange={(value) => setValue("printEmailText", value)} placeholder="Enter business email" />
            <SettingToggle checked={Boolean(settings.printPhoneEnabled ?? true)} onChange={(value) => setValue("printPhoneEnabled", value)} label="Phone Number" /><Field label="Phone Number" value={phone} onChange={(value) => setValue("printPhoneText", value)} placeholder="Enter phone number" />
            <SettingToggle checked={Boolean(settings.printGstinEnabled ?? true)} onChange={(value) => setValue("printGstinEnabled", value)} label="GSTIN on Sale" /><Field label="GSTIN on Sale" value={gstin} onChange={(value) => setValue("printGstinText", value)} placeholder="Enter GSTIN" />
          </div>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[["Paper Size", "printPaperSize", paperSize, ["A4", "A5", "Letter", "Thermal 80mm"]], ["Orientation", "printOrientation", orientation, ["Portrait", "Landscape"]], ["Company Name Text Size", "printCompanyNameSize", nameSize, ["Small", "Medium", "Large"]], ["Invoice Text Size", "printInvoiceTextSize", invoiceSize, ["Small", "Medium", "Large"]]].map(([label, key, value, options]) => <label key={String(key)} className="text-[11px] text-[#263445]">{label}<CustomSelect value={String(value)} onChange={(event) => setValue(String(key), event.target.value)} className="mt-1 h-10 w-full rounded border border-[#dce2ea] bg-white px-2 text-[13px] text-[#202b38]">{(options as string[]).map((option) => <option key={option}>{option}</option>)}</CustomSelect></label>)}
        </div>
      </> : <div className="mt-5 rounded border border-[#dce2e9] bg-white p-4"><h2 className="mb-2 text-[15px] font-semibold text-[#171717]">Invoice Colors</h2><p className="mb-4 text-xs text-[#64748b]">Choose the accent color used for invoice headings and table borders.</p><div className="flex flex-wrap gap-3">{colors.map((item) => <button type="button" key={item} aria-label={`Use color ${item}`} aria-pressed={color === item} onClick={() => setValue("printThemeColor", item)} className={`h-9 w-9 rounded-full border-2 ${color === item ? "border-[#1d2030] ring-2 ring-blue-200" : "border-white shadow"}`} style={{ backgroundColor: item }} />)}<input aria-label="Custom invoice color" type="color" value={color} onChange={(event) => setValue("printThemeColor", event.target.value)} className="h-9 w-12 cursor-pointer rounded border p-0.5" /></div></div>}
    </section>

    <section className="min-w-0 border border-[#d8d8d8] bg-[#ededed] p-3">
      <div className={`mx-auto overflow-hidden border border-[#c8c8c8] bg-white p-3 shadow-sm ${thermal ? "min-h-[720px] max-w-[350px]" : "min-h-[650px] max-w-[900px]"}`} style={{ fontSize: invoiceSize === "Small" ? "10px" : invoiceSize === "Large" ? "14px" : "12px", color }}>
        {thermal ? <ThermalReceiptPreview settings={settings} name={name} phone={phone} gstin={gstin} logo={logo} paperSize={thermalPaperSize} customChars={thermalCustomChars} /> : <InvoicePreviewMarkup layout={layout} name={name} phone={phone} gstin={gstin} address={address} email={email} logo={logo} showName={Boolean(settings.printCompanyName ?? true)} showLogo={Boolean(settings.printLogo ?? true)} showAddress={Boolean(settings.printAddressEnabled ?? true)} showEmail={Boolean(settings.printEmailEnabled ?? true)} showPhone={Boolean(settings.printPhoneEnabled ?? true)} showGstin={Boolean(settings.printGstinEnabled ?? true)} />}
      </div>
    </section>
  </div>;
}
