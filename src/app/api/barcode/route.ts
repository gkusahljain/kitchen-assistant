import { NextRequest } from "next/server";
import { corsOptionsResponse, withCors } from "@/lib/cors";
import { lookupBarcodeOpenFoodFacts } from "@/lib/openFoodFacts";

export async function OPTIONS() {
  return corsOptionsResponse();
}

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code")?.trim();
  if (!code) {
    return withCors({ error: "Missing barcode parameter" }, { status: 400 });
  }

  const product = await lookupBarcodeOpenFoodFacts(code);
  return withCors({ product });
}
