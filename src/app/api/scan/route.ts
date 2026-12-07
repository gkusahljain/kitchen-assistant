import { Type } from "@google/genai";
import { NextRequest } from "next/server";
import { corsOptionsResponse, withCors } from "@/lib/cors";
import { addDaysIso, inferDefaultLocation, inferDefaultShelfLifeDays, PANTRY_CATEGORIES } from "@/lib/freshness";
import { generateWithGeminiFallback } from "@/lib/gemini";
import { OpenFoodFactsProduct } from "@/lib/openFoodFacts";
import { PantryCategory, ScanResult, StorageLocation } from "@/types/kitchen";

const SCAN_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    productName: { type: Type.STRING },
    brand: { type: Type.STRING, nullable: true },
    category: {
      type: Type.STRING,
      enum: PANTRY_CATEGORIES,
    },
    location: {
      type: Type.STRING,
      enum: ["Fridge", "Freezer", "Pantry", "Counter"],
    },
    expiryDate: {
      type: Type.STRING,
      nullable: true,
      description: "Strict ISO YYYY-MM-DD expiry or best-before date if printed or inferable.",
    },
    manufactureDate: {
      type: Type.STRING,
      nullable: true,
      description: "Strict ISO YYYY-MM-DD manufacture/packed date if printed.",
    },
    dateType: {
      type: Type.STRING,
      enum: ["EXP", "BB", "USE_BY", "ESTIMATED"],
    },
    rawDateText: {
      type: Type.STRING,
      nullable: true,
      description: "Exact printed date string spotted on the label (e.g. EXP 12/26 or BB 04 NOV 2026).",
    },
    quantityValue: { type: Type.NUMBER },
    unit: { type: Type.STRING },
    weightLabel: { type: Type.STRING, nullable: true },
    confidence: {
      type: Type.NUMBER,
      description: "Confidence from 0.0 to 1.0",
    },
  },
  required: [
    "productName",
    "category",
    "location",
    "dateType",
    "quantityValue",
    "unit",
    "confidence",
  ],
};

function sanitizeIsoDate(value?: string | null): string | null {
  if (!value) return null;
  const match = value.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  if (m < 1 || m > 12 || d < 1 || d > 31 || y < 2020 || y > 2040) return null;
  return `${match[1]}-${match[2]}-${match[3]}`;
}

export async function OPTIONS() {
  return corsOptionsResponse();
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      imageBase64,
      mimeType = "image/jpeg",
      barcode,
      barcodeHint,
      todayIso,
    }: {
      imageBase64?: string;
      mimeType?: string;
      barcode?: string;
      barcodeHint?: OpenFoodFactsProduct | null;
      todayIso?: string;
    } = body;

    if (!imageBase64 && !barcodeHint) {
      return withCors(
        { error: "Provide a camera frame or barcode metadata to analyze." },
        { status: 400 }
      );
    }

    const referenceDate = sanitizeIsoDate(todayIso) || addDaysIso(0);

    // If only barcode metadata exists with no image frame, return instant barcode result
    if (!imageBase64 && barcodeHint) {
      const cat = barcodeHint.category;
      const result: ScanResult = {
        productName: barcodeHint.name,
        brand: barcodeHint.brand,
        category: cat,
        location: inferDefaultLocation(cat),
        barcode: barcodeHint.barcode,
        imageUrl: barcodeHint.imageUrl,
        expiryDate: addDaysIso(inferDefaultShelfLifeDays(cat)),
        manufactureDate: null,
        dateType: "ESTIMATED",
        rawDateText: null,
        quantityValue: 1,
        unit: "pack",
        weightLabel: barcodeHint.quantityLabel || undefined,
        confidence: 0.85,
        source: "barcode",
      };
      return withCors({ result, modelUsed: "open-food-facts" });
    }

    // Strip data URI prefix if present
    const cleanBase64 = (imageBase64 || "").replace(/^data:image\/[a-zA-Z+]+;base64,/, "");

    const barcodeContext = barcodeHint
      ? `Stage-1 Barcode Lock already identified this product via Open Food Facts:
- Name: ${barcodeHint.name}
- Brand: ${barcodeHint.brand ?? "Unknown"}
- Category: ${barcodeHint.category}
- Weight/Size: ${barcodeHint.quantityLabel ?? "Unknown"}
- Barcode: ${barcodeHint.barcode}
Use this product identity unless the label clearly shows something different, and focus heavily on extracting the printed expiry / best-before / manufacture date.`
      : barcode
      ? `Barcode detected: ${barcode} (no Open Food Facts record found). Identify the product from the image.`
      : `No barcode was scanned. Identify the product, category, weight/quantity, and any printed dates directly from the image.`;

    const prompt = `You are Ctrl + Kitchen's retail-grade multimodal food label & expiry scanner.
Today's local date is ${referenceDate}.

${barcodeContext}

Inspect the packaging image carefully, including dot-matrix prints, curved packaging, stamped ink, embossed text, and international date formats:
- Examples you MUST normalize to strict ISO YYYY-MM-DD:
  - "EXP 12/26" or "12/2026" (MM/YY or MM/YYYY) -> last day of that month, e.g. "2026-12-31".
  - "BB: 04 NOV 2026" or "BEST BEFORE 04/11/26" -> "2026-11-04".
  - "USE BY 2026-12-07" -> "2026-12-07".
  - "MFD 01/12/26" or "PKD" -> put in manufactureDate, and if shelf life or expiry isn't printed, estimate expiryDate realistically for the product category and set dateType to "ESTIMATED".
- If no expiry date is visible at all (e.g. fresh produce or front-of-pack only), estimate a realistic shelf life from ${referenceDate} based on the food type and set dateType to "ESTIMATED" with lower confidence (~0.55-0.75).
- For quantityValue, return a clean integer count of packages/items visible (usually 1), and put the package weight/volume in weightLabel (e.g., "500g", "1L", "250ml").
- Return valid JSON matching the schema.`;

    const { text, modelUsed } = await generateWithGeminiFallback({
      contents: [
        {
          role: "user",
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType,
                data: cleanBase64,
              },
            },
          ],
        },
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: SCAN_RESPONSE_SCHEMA,
        temperature: 0.1,
      },
    });

    const parsed = JSON.parse(text);
    const category: PantryCategory = PANTRY_CATEGORIES.includes(parsed.category)
      ? parsed.category
      : barcodeHint?.category || "Pantry Staples";

    const location: StorageLocation = ["Fridge", "Freezer", "Pantry", "Counter"].includes(
      parsed.location
    )
      ? parsed.location
      : inferDefaultLocation(category);

    const normalizedExpiry =
      sanitizeIsoDate(parsed.expiryDate) ||
      addDaysIso(inferDefaultShelfLifeDays(category));

    const result: ScanResult = {
      productName: parsed.productName || barcodeHint?.name || "Scanned Grocery Item",
      brand: parsed.brand || barcodeHint?.brand || undefined,
      category,
      location,
      barcode: barcode || barcodeHint?.barcode || undefined,
      imageUrl: barcodeHint?.imageUrl || undefined,
      expiryDate: normalizedExpiry,
      manufactureDate: sanitizeIsoDate(parsed.manufactureDate),
      dateType: parsed.dateType || "ESTIMATED",
      rawDateText: parsed.rawDateText || null,
      quantityValue: Math.max(1, Math.round(Number(parsed.quantityValue) || 1)),
      unit: parsed.unit || "pack",
      weightLabel: parsed.weightLabel || barcodeHint?.quantityLabel || undefined,
      confidence: Math.min(1, Math.max(0.1, Number(parsed.confidence) || 0.75)),
      source: barcodeHint ? "hybrid" : "vision",
    };

    return withCors({ result, modelUsed });
  } catch (err) {
    console.error("Scan API error:", err);
    const message = err instanceof Error ? err.message : "Failed to analyze image";
    return withCors({ error: message }, { status: 500 });
  }
}
