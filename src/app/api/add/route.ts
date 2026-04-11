import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { eventBus } from "@/lib/eventBus";
import { registerHandlers } from "@/lib/handlers";

registerHandlers();

export async function POST(request: NextRequest) {
  try {
    const { userId, number } = await request.json();

    if (!userId || typeof number !== "number") {
      return NextResponse.json(
        { error: "userId and number are required" },
        { status: 400 }
      );
    }

    await prisma.user.upsert({
      where: { id: userId },
      create: { id: userId },
      update: {},
    });

    const [counter] = await prisma.$transaction([
      prisma.counter.upsert({
        where: { userId },
        create: { userId, total: number },
        update: { total: { increment: number } },
      }),
      prisma.history.create({
        data: { userId, value: number },
      }),
    ]);

    eventBus.emit("number:added", {
      userId,
      value: number,
      newTotal: counter.total,
    });

    return NextResponse.json({ total: counter.total });
  } catch (error) {
    console.error("Error in /api/add:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
