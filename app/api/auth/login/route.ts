import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  SESSION_COOKIE_NAME,
  createSessionToken,
  getSessionCookieOptions,
  verifyPassword,
} from "@/lib/auth";
import { getSafeLoginDestination } from "@/lib/login-destination";

function failureResponse(
  request: NextRequest,
  error: string,
  status: number,
  isFormSubmission: boolean,
  errorCode: "invalid" | "unavailable"
) {
  if (isFormSubmission) {
    const destination = new URL("/login", request.url);
    destination.searchParams.set("error", errorCode);
    return NextResponse.redirect(destination, 303);
  }
  return NextResponse.json({ error }, { status });
}

export async function POST(req: NextRequest) {
  const contentType = req.headers.get("content-type") ?? "";
  const isFormSubmission =
    contentType.includes("application/x-www-form-urlencoded") ||
    contentType.includes("multipart/form-data");

  try {
    const body = isFormSubmission
      ? Object.fromEntries((await req.formData()).entries())
      : await req.json();
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (!email || !password) {
      return failureResponse(
        req,
        "Email and password are required",
        400,
        isFormSubmission,
        "invalid"
      );
    }

    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user || !user.isActive || !verifyPassword(password, user.passwordHash)) {
      await prisma.auditLog.create({
        data: {
          userId: null,
          action: "LOGIN_FAILED",
          entityType: "Authentication",
          entityId: "login",
          details: { reason: "INVALID_CREDENTIALS" },
        },
      });
      return failureResponse(
        req,
        "Invalid email or password",
        401,
        isFormSubmission,
        "invalid"
      );
    }

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: "LOGIN",
        entityType: "User",
        entityId: user.id,
        details: { email: user.email },
      },
    });

    const token = createSessionToken({
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    });

    const destination = getSafeLoginDestination(
      typeof body.from === "string" ? body.from : null
    );
    const res = isFormSubmission
      ? NextResponse.redirect(new URL(destination, req.url), 303)
      : NextResponse.json({
          user: {
            id: user.id,
            email: user.email,
            name: user.name,
            role: user.role,
          },
        });

    res.cookies.set(SESSION_COOKIE_NAME, token, getSessionCookieOptions());
    return res;
  } catch (err) {
    console.error("Login error:", err instanceof Error ? err.name : "Unknown error");
    return failureResponse(
      req,
      "Authentication failed",
      500,
      isFormSubmission,
      "unavailable"
    );
  }
}
