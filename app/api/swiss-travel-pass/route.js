import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import {
  getAllSwissTravelPassData,
  getSwissTravelPassPrice
} from "@/lib/swissTravelPassCache";

function parseIntegerParam(value, paramName) {
  if (value === null) {
    return null;
  }
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    throw new Error(`Query parameter "${paramName}" must be numeric.`);
  }
  return parsed;
}

export async function GET(request) {
  const supabase = getSupabaseAdmin();
  const { searchParams } = new URL(request.url);

  const type = searchParams.get("type");
  const durationParam = searchParams.get("duration");
  const classParam = searchParams.get("class");

  if (type && durationParam && classParam) {
    try {
      const duration = parseIntegerParam(durationParam, "duration");
      const validityParam = searchParams.get("validity");
      const yearParam = searchParams.get("year");
      const validity = validityParam ? parseIntegerParam(validityParam, "validity") : undefined;
      const year = yearParam ? parseIntegerParam(yearParam, "year") : undefined;

      const price = await getSwissTravelPassPrice(
        {
          type,
          duration,
          class: classParam,
          validity,
          year
        },
        supabase
      );

      if (!price) {
        return NextResponse.json(
          { message: "Swiss Travel Pass price not found." },
          { status: 404 }
        );
      }

      return NextResponse.json(price);
    } catch (error) {
      if (error?.message?.startsWith("Query parameter")) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      return NextResponse.json(
        {
          error: error?.message ?? "Unable to fetch Swiss Travel Pass price."
        },
        { status: 500 }
      );
    }
  }

  try {
    const data = await getAllSwissTravelPassData(supabase);
    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json(
      {
        error: error?.message ?? "Unable to fetch Swiss Travel Pass data."
      },
      { status: 500 }
    );
  }
}

export const dynamic = "force-dynamic";
