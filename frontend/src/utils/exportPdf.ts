"use client";

import type { SlideSpec } from "@/slides/registry";

const PDF_WIDTH_IN = 13.3333333;
const PDF_HEIGHT_IN = 7.5;
const CAPTURE_WIDTH_PX = 1920;
const CAPTURE_HEIGHT_PX = 1080;

export interface ExportPdfOptions {
  slides: Array<{ slide_number: number; spec: SlideSpec }>;
  fileName?: string;
  /** Switches the off-screen 1920×1080 capture stage to render the given slide spec. */
  renderSlide: (spec: SlideSpec) => void;
  /** Returns the DOM element representing the rendered 1920×1080 slide canvas. */
  getCaptureElement: () => HTMLElement | null;
  /** Optional progress callback for UI status text (e.g. "2 / 10"). */
  onProgress?: (current: number, total: number) => void;
  /** Milliseconds to wait for fonts and Chart.js animations to settle before capture. */
  settleMs?: number;
}

const waitFrames = (count = 2) =>
  new Promise<void>((resolve) => {
    const step = (remaining: number) => {
      if (remaining <= 0) resolve();
      else requestAnimationFrame(() => step(remaining - 1));
    };
    step(count);
  });

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Generates and downloads a widescreen 16:9 `.pdf` entirely client-side
 * by capturing each rendered slide at high resolution with `html-to-image`
 * and packing pages into a `jsPDF` document (0 MB backend RAM).
 */
export async function exportSlidesToPdf({
  slides,
  fileName = "Kelostats_Presentation",
  renderSlide,
  getCaptureElement,
  onProgress,
  settleMs = 520,
}: ExportPdfOptions): Promise<void> {
  if (!slides || slides.length === 0) {
    throw new Error("No slides available to export.");
  }

  const [{ toJpeg }, { jsPDF }] = await Promise.all([
    import("html-to-image"),
    import("jspdf"),
  ]);

  // Ensure web fonts are loaded before first capture
  if (typeof document !== "undefined" && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const pdf = new jsPDF({
    orientation: "landscape",
    unit: "in",
    format: [PDF_WIDTH_IN, PDF_HEIGHT_IN],
    compress: true,
  });

  const sortedSlides = [...slides].sort((a, b) => a.slide_number - b.slide_number);

  for (let i = 0; i < sortedSlides.length; i++) {
    const { spec } = sortedSlides[i];
    onProgress?.(i + 1, sortedSlides.length);

    renderSlide(spec);
    await waitFrames(3);
    await sleep(settleMs);
    await waitFrames(2);

    const el = getCaptureElement();
    if (!el) {
      throw new Error(`Slide capture surface missing for slide ${i + 1}.`);
    }

    const bgColor =
      spec.background ?? (spec.variant === "dark" ? "#141414" : "#FFFFFF");

    const dataUrl = await toJpeg(el, {
      width: CAPTURE_WIDTH_PX,
      height: CAPTURE_HEIGHT_PX,
      pixelRatio: 1.5,
      quality: 0.94,
      backgroundColor: bgColor,
      cacheBust: true,
      skipAutoScale: true,
    });

    if (i > 0) {
      pdf.addPage([PDF_WIDTH_IN, PDF_HEIGHT_IN], "landscape");
    }

    pdf.addImage(dataUrl, "JPEG", 0, 0, PDF_WIDTH_IN, PDF_HEIGHT_IN, undefined, "FAST");
  }

  const safeName =
    String(fileName || "Kelostats_Presentation")
      .trim()
      .replace(/[<>:"/\\|?*]+/g, "_") || "Kelostats_Presentation";
  const outputFile = safeName.toLowerCase().endsWith(".pdf") ? safeName : `${safeName}.pdf`;

  pdf.save(outputFile);
}
