/**
 * HTML 要素を A4 サイズの PDF に変換して保存するユーティリティ。
 * html2canvas でキャプチャし jsPDF で A4 複数ページに分割する。
 *
 * Tauri WebView では window.print() が OS の印刷ダイアログを出さないことがあるため、
 * 確定申告書類などは常にここで PDF ファイルを直接生成してダウンロードさせる。
 */

import html2canvas from "html2canvas";
import jsPDF from "jspdf";

export interface SaveHtmlAsPdfOptions {
  filename: string;
  marginMm?: number;
}

async function waitForFonts(): Promise<void> {
  if (typeof document !== "undefined" && (document as Document & { fonts?: FontFaceSet }).fonts) {
    try {
      await (document as Document & { fonts: FontFaceSet }).fonts.ready;
    } catch {
      // ignore
    }
  }
}

export async function saveHtmlAsPdf(
  element: HTMLElement,
  options: SaveHtmlAsPdfOptions,
): Promise<void> {
  const { filename, marginMm = 10 } = options;
  await waitForFonts();
  const pdf = new jsPDF({
    unit: "mm",
    format: "a4",
    orientation: "portrait",
  });
  await appendElementToPdf(pdf, element, { marginMm, isFirst: true });
  pdf.save(filename);
}

/**
 * 複数のセクション要素を、それぞれを独立した（新しい）ページとして
 * 1 つの PDF ファイルにまとめて保存する。
 * 1 セクションが 1 ページに収まらない場合は自動的に改ページされる。
 */
export async function saveMultiSectionPdf(
  sections: HTMLElement[],
  options: SaveHtmlAsPdfOptions,
): Promise<void> {
  const { filename, marginMm = 10 } = options;
  await waitForFonts();
  const pdf = new jsPDF({
    unit: "mm",
    format: "a4",
    orientation: "portrait",
  });

  for (let i = 0; i < sections.length; i++) {
    await appendElementToPdf(pdf, sections[i], {
      marginMm,
      isFirst: i === 0,
    });
  }

  pdf.save(filename);
}

async function appendElementToPdf(
  pdf: jsPDF,
  element: HTMLElement,
  opts: { marginMm: number; isFirst: boolean },
): Promise<void> {
  const { marginMm, isFirst } = opts;

  const canvas = await html2canvas(element, {
    scale: 2,
    backgroundColor: "#ffffff",
    useCORS: true,
    logging: false,
    windowWidth: element.scrollWidth,
  });

  const pageWidthMm = pdf.internal.pageSize.getWidth();
  const pageHeightMm = pdf.internal.pageSize.getHeight();
  const usableWidthMm = pageWidthMm - marginMm * 2;
  const pxPerMm = canvas.width / usableWidthMm;
  const usablePageHeightPx = (pageHeightMm - marginMm * 2) * pxPerMm;

  let renderedHeightPx = 0;
  let pageIndexInSection = 0;

  while (renderedHeightPx < canvas.height) {
    const sliceHeightPx = Math.min(
      usablePageHeightPx,
      canvas.height - renderedHeightPx,
    );

    const pageCanvas = document.createElement("canvas");
    pageCanvas.width = canvas.width;
    pageCanvas.height = sliceHeightPx;
    const ctx = pageCanvas.getContext("2d");
    if (!ctx) throw new Error("PDF 生成に失敗しました。");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
    ctx.drawImage(
      canvas,
      0,
      renderedHeightPx,
      canvas.width,
      sliceHeightPx,
      0,
      0,
      canvas.width,
      sliceHeightPx,
    );

    const pageImgData = pageCanvas.toDataURL("image/jpeg", 0.92);
    const pageImgHeightMm = sliceHeightPx / pxPerMm;

    const shouldAddPage = !(isFirst && pageIndexInSection === 0);
    if (shouldAddPage) pdf.addPage();

    pdf.addImage(
      pageImgData,
      "JPEG",
      marginMm,
      marginMm,
      usableWidthMm,
      pageImgHeightMm,
    );

    renderedHeightPx += sliceHeightPx;
    pageIndexInSection += 1;
  }
}
