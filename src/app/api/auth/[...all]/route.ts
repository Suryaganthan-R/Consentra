import { toNextJsHandler } from "better-auth/next-js";
import { NextResponse } from "next/server";
import { auth } from "@/server/auth/auth";
import { checkRateLimit } from "@/server/rate-limit";
import { requestMeta } from "@/server/request-context";

const handlers = toNextJsHandler(auth);

function limited(handler: (request: Request) => Promise<Response>) {
  return async (request: Request) => {
    const key = requestMeta(request.headers).ip ?? "unknown";
    if (!(await checkRateLimit("auth", key))) {
      return NextResponse.json({ message: "Too many requests" }, { status: 429 });
    }
    return handler(request);
  };
}

export const GET = limited(handlers.GET);
export const POST = limited(handlers.POST);
