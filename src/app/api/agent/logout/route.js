import { NextResponse } from "next/server";
import { appUrl } from "@/lib/appUrl";
import { AGENT_SESSION_COOKIE, getAgentCookieOptions } from "@/lib/agentAuth";

export async function POST(request) {
  const response = NextResponse.redirect(appUrl(request, "/login"), 303);

  response.cookies.set(AGENT_SESSION_COOKIE, "", {
    ...getAgentCookieOptions(),
    maxAge: 0,
  });

  return response;
}
