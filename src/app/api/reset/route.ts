import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { eventBus } from "@/lib/eventBus";
import { registerHandlers } from "@/lib/handlers";

registerHandlers();

export async function POST(request: NextRequest) {
  try {
    const { userId } = await request.json();

    if (!userId) {
      return NextResponse.json(
        { error: "userId is required" },
        { status: 400 }
      );
    }

    await prisma.$transaction([
      prisma.counter.updateMany({
        where: { userId },
        data: { total: 0 },
      }),
      prisma.history.deleteMany({
        where: { userId },
      }),
    ]);

    eventBus.emit("counter:reset", { userId });

    return NextResponse.json({ total: 0 });
  } catch (error) {
    console.error("Error in /api/reset:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
