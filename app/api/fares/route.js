import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { getAllFares, getFare, removeFare, upsertFare } from "@/lib/fareCache";

const REQUIRED_FIELDS = [
  "departure",
  "arrival",
  "second_class_price",
  "first_class_price",
  "duration",
  "transfer_counts"
];

function validatePayload(payload) {
  const missing = REQUIRED_FIELDS.filter(
    (field) =>
      payload[field] === undefined ||
      payload[field] === null ||
      (typeof payload[field] === "string" && payload[field].trim() === "")
  );

  if (missing.length > 0) {
    return `Missing required fields: ${missing.join(", ")}`;
  }

  return null;
}

export async function GET(request) {
  const supabase = getSupabaseAdmin();
  const { searchParams } = new URL(request.url);
  const departure = searchParams.get("departure");
  const arrival = searchParams.get("arrival");

  try {
    if (departure && arrival) {
      const fare = await getFare(departure, arrival, supabase);

      if (!fare) {
        return NextResponse.json(
          { message: "Fare not found" },
          { status: 404 }
        );
      }

      return NextResponse.json(fare);
    }

    const fares = await getAllFares(supabase);
    return NextResponse.json({ fares });
  } catch (error) {
    return NextResponse.json(
      { error: error?.message ?? "Unable to fetch fares" },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  const supabase = getSupabaseAdmin();
  const payload = await request.json();
  const validationError = validatePayload(payload);

  if (validationError) {
    return NextResponse.json({ error: validationError }, { status: 400 });
  }

  try {
    const { data, error } = await supabase
      .from("point_to_point_fares")
      .insert({
        departure: payload.departure,
        arrival: payload.arrival,
        second_class_price: Number(payload.second_class_price),
        first_class_price: Number(payload.first_class_price),
        duration: payload.duration,
        transfer_counts: Number(payload.transfer_counts),
        via: payload.via ?? []
      })
      .select()
      .single();

    if (error) {
      throw error;
    }

    upsertFare(data);

    return NextResponse.json(data, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error?.message ?? "Unable to create fare" },
      { status: 500 }
    );
  }
}

export async function PUT(request) {
  const supabase = getSupabaseAdmin();
  const payload = await request.json();

  if (!payload.id) {
    return NextResponse.json(
      { error: "Missing fare id for update" },
      { status: 400 }
    );
  }

  const validationError = validatePayload(payload);

  if (validationError) {
    return NextResponse.json({ error: validationError }, { status: 400 });
  }

  try {
    const { data, error } = await supabase
      .from("point_to_point_fares")
      .update({
        departure: payload.departure,
        arrival: payload.arrival,
        second_class_price: Number(payload.second_class_price),
        first_class_price: Number(payload.first_class_price),
        duration: payload.duration,
        transfer_counts: Number(payload.transfer_counts),
        via: payload.via ?? []
      })
      .eq("id", payload.id)
      .select()
      .single();

    if (error) {
      throw error;
    }

    upsertFare(data);

    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json(
      { error: error?.message ?? "Unable to update fare" },
      { status: 500 }
    );
  }
}

export async function DELETE(request) {
  const supabase = getSupabaseAdmin();
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");

  if (!id) {
    return NextResponse.json(
      { error: "Missing fare id for deletion" },
      { status: 400 }
    );
  }

  try {
    const { data, error } = await supabase
      .from("point_to_point_fares")
      .delete()
      .eq("id", id)
      .select()
      .single();

    if (error) {
      throw error;
    }

    removeFare(data.departure, data.arrival);

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      { error: error?.message ?? "Unable to delete fare" },
      { status: 500 }
    );
  }
}
