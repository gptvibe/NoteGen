import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import { createCanvas } from "@napi-rs/canvas";
import {
  Document,
  HeadingLevel,
  ImageRun,
  Packer,
  Paragraph,
  TextRun,
} from "docx";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

async function createTextPdf(targetPath: string) {
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const page = pdfDoc.addPage([595, 842]);

  page.drawText("Acids and Bases Revision Pack", {
    x: 48,
    y: 790,
    size: 22,
    font: boldFont,
    color: rgb(0.1, 0.12, 0.2),
  });
  page.drawText(
    "Acids donate protons, while bases accept protons. Strong acids dissociate almost completely in water. Neutralisation forms a salt and water.",
    {
      x: 48,
      y: 736,
      size: 12,
      font,
      maxWidth: 500,
      lineHeight: 18,
      color: rgb(0.18, 0.2, 0.3),
    },
  );
  page.drawText("Common mistakes", {
    x: 48,
    y: 660,
    size: 17,
    font: boldFont,
    color: rgb(0.1, 0.12, 0.2),
  });
  page.drawText(
    "Students often confuse strong acids with concentrated acids. Strength depends on ionisation, not concentration alone. pH = -log10[H+].",
    {
      x: 48,
      y: 626,
      size: 12,
      font,
      maxWidth: 500,
      lineHeight: 18,
      color: rgb(0.18, 0.2, 0.3),
    },
  );

  const secondPage = pdfDoc.addPage([595, 842]);
  secondPage.drawText("Titration Curve Notes", {
    x: 48,
    y: 790,
    size: 22,
    font: boldFont,
    color: rgb(0.1, 0.12, 0.2),
  });
  secondPage.drawText(
    "A titration curve shows a sharp pH change near the equivalence point. Exam questions often ask why the indicator changes colour close to the endpoint. Compare strong acid-strong base and weak acid-strong base curves carefully.",
    {
      x: 48,
      y: 736,
      size: 12,
      font,
      maxWidth: 500,
      lineHeight: 18,
      color: rgb(0.18, 0.2, 0.3),
    },
  );

  await writeFile(targetPath, await pdfDoc.save());
}

function createScannedPagePng() {
  const canvas = createCanvas(1200, 1600);
  const context = canvas.getContext("2d");

  context.fillStyle = "#f8f4eb";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#1e293b";
  context.font = "bold 54px Arial";
  context.fillText("Teacher Margin Notes", 120, 180);
  context.font = "36px Arial";
  context.fillText("Endpoint is where the indicator changes colour.", 120, 320);
  context.fillText("Graph labels are partly unclear in the scan.", 120, 390);
  context.fillText("Tables and formula notation may be incomplete.", 120, 460);
  context.strokeStyle = "#475569";
  context.lineWidth = 8;
  context.strokeRect(110, 250, 950, 320);
  context.beginPath();
  context.moveTo(140, 720);
  context.lineTo(880, 720);
  context.lineTo(940, 620);
  context.stroke();

  return canvas.toBuffer("image/png");
}

async function createScannedPdf(targetPath: string) {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595, 842]);
  const png = await pdfDoc.embedPng(createScannedPagePng());
  const scaled = png.scale(0.45);

  page.drawImage(png, {
    x: 28,
    y: 42,
    width: scaled.width,
    height: scaled.height,
  });

  await writeFile(targetPath, await pdfDoc.save());
}

async function createDocx(targetPath: string) {
  const doc = new Document({
    sections: [
      {
        children: [
          new Paragraph({
            text: "Biology Lesson Outline",
            heading: HeadingLevel.HEADING_1,
          }),
          new Paragraph({
            children: [
              new TextRun(
                "Cells contain membrane-bound structures that carry out specific functions.",
              ),
            ],
          }),
          new Paragraph({
            text: "Key comparisons",
            heading: HeadingLevel.HEADING_2,
          }),
          new Paragraph({
            text: "Plant cells usually contain a cell wall and chloroplasts.",
            bullet: {
              level: 0,
            },
          }),
          new Paragraph({
            text: "Animal cells do not contain chloroplasts.",
            bullet: {
              level: 0,
            },
          }),
          new Paragraph({
            children: [
              new ImageRun({
                data: createScannedPagePng(),
                type: "png",
                transformation: {
                  width: 160,
                  height: 220,
                },
              }),
            ],
          }),
        ],
      },
    ],
  });

  await writeFile(targetPath, await Packer.toBuffer(doc));
}

async function main() {
  const targetDir = path.resolve("tests", "fixtures", "documents");

  await mkdir(targetDir, { recursive: true });
  await createTextPdf(path.join(targetDir, "textbook-sample.pdf"));
  await createScannedPdf(path.join(targetDir, "scanned-notes.pdf"));
  await createDocx(path.join(targetDir, "lesson-outline.docx"));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
