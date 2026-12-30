import { NextResponse } from "next/server";
import { getPickOfTheDay } from "@/lib/home-feed";

export async function GET() {
  return NextResponse.json(await getPickOfTheDay());
}
