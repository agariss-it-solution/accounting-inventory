import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";

/** Render a document element as a single-page PDF blob. */
export async function elementAsPdfBlob(element: HTMLElement) {
  const width = Math.ceil(element.getBoundingClientRect().width);
  if (!width || !element.scrollHeight) throw new Error("The document is not ready to download.");

  const previousMarker = element.getAttribute("data-pdf-export-root");
  element.setAttribute("data-pdf-export-root", "true");
  let canvas: HTMLCanvasElement;

  try {
    canvas = await html2canvas(element, {
      backgroundColor: "#ffffff",
      scale: 2,
      useCORS: true,
      allowTaint: false,
      imageTimeout: 15000,
      logging: false,
      onclone: (clonedDocument) => {
        const clonedRoot = clonedDocument.querySelector<HTMLElement>(
          '[data-pdf-export-root="true"]',
        );
        if (!clonedRoot) return;
        clonedRoot.style.width = `${width}px`;
        clonedRoot.style.maxWidth = "none";
        clonedRoot.style.height = "auto";
        clonedRoot.style.minHeight = "0";
        clonedRoot.style.margin = "0";
        clonedRoot.style.padding = "16px";
        clonedRoot.style.boxShadow = "none";
        clonedRoot.style.backgroundColor = "#ffffff";
      },
    });
  } finally {
    if (previousMarker === null) element.removeAttribute("data-pdf-export-root");
    else element.setAttribute("data-pdf-export-root", previousMarker);
  }

  // Invoices are always portrait and must fit on one page, including long item lists.
  const pdf = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4", compress: true });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 12;
  const outputWidth = pageWidth - margin * 2;
  const outputPageHeight = pageHeight - margin * 2;
  const fitScale = Math.min(outputWidth / canvas.width, outputPageHeight / canvas.height);
  const outputImageWidth = canvas.width * fitScale;
  const outputImageHeight = canvas.height * fitScale;
  const left = (pageWidth - outputImageWidth) / 2;
  const top = (pageHeight - outputImageHeight) / 2;
  pdf.addImage(canvas, "JPEG", left, top, outputImageWidth, outputImageHeight, undefined, "FAST");

  canvas.width = 0;
  canvas.height = 0;
  return pdf.output("blob");
}

/** Render only the invoice element and save it directly as a PDF file. */
export async function downloadElementAsPdf(element: HTMLElement, filename: string) {
  const blob = await elementAsPdfBlob(element);
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
