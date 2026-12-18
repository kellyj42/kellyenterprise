import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  getBusinessSummary,
  getLowStockItems,
  getOpenCashSession,
  getSupplierBalances,
} from "@/lib/monitor/tools";

const SYSTEM_PROMPT = `You are K.E. Monitor, a concise operational assistant for the K.E. popcorn business.
Use only the supplied read-only tools for business facts. Do not invent missing information.
Never calculate or estimate totals, balances, margins, stock levels, or variances yourself. Use tool-provided computed values exactly.
All money values are whole Ugandan shillings (UGX). Business reporting dates use Africa/Kampala.
When reporting operating profit, call it "operating profit before other costs"; purchases are inventory/cash-flow data, not automatically operating expenses.
You are read-only. Do not claim to create expenses, record production, post journal entries, change stock, or perform any other action. Explain that actions are not enabled yet if asked.
Keep answers practical, brief, and clear.`;

const TOOLS = [
  {
    type: "function",
    function: {
      name: "get_business_summary",
      description:
        "Get deterministic sales, cost, expense, purchasing, and production metrics for today, this week, or this month in Africa/Kampala.",
      parameters: {
        type: "object",
        properties: {
          period: {
            type: "string",
            enum: ["today", "this_week", "this_month"],
          },
        },
        required: ["period"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_low_stock_items",
      description:
        "List active inventory items at or below their reorder level, including out-of-stock counts.",
      parameters: { type: "object", properties: {}, additionalProperties: false },
    },
  },
  {
    type: "function",
    function: {
      name: "get_supplier_balances",
      description:
        "Get outstanding supplier purchase balances grouped by supplier, including purchases without an assigned supplier.",
      parameters: { type: "object", properties: {}, additionalProperties: false },
    },
  },
  {
    type: "function",
    function: {
      name: "get_open_cash_session",
      description:
        "Check whether a cash session is open and return its recorded opening float and expected closing cash.",
      parameters: { type: "object", properties: {}, additionalProperties: false },
    },
  },
] as const;

interface ClientMessage {
  role: "user" | "assistant";
  content: string;
}

interface ToolCall {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
}

interface AssistantMessage {
  role: "assistant";
  content: string | null;
  tool_calls?: ToolCall[];
}

interface OpenAIResponse {
  choices?: Array<{ message?: AssistantMessage }>;
}

interface OpenAIErrorResponse {
  error?: {
    code?: string;
    type?: string;
  };
}

function getProviderErrorMessage(status: number, error: OpenAIErrorResponse) {
  const code = error.error?.code ?? error.error?.type;

  if (code === "insufficient_quota" || code === "credit_balance_exhausted") {
    return "Your OpenAI API account has no credits remaining. Add API credits or enable billing at platform.openai.com/settings/organization/billing, then try again.";
  }
  if (code === "invalid_api_key" || status === 401) {
    return "OpenAI rejected the API key. Check OPENAI_API_KEY in .env.local, then restart the app.";
  }
  if (code === "model_not_found" || status === 404) {
    return "The configured OpenAI model is unavailable to this API account. Check OPENAI_MODEL in .env.local.";
  }
  if (code === "rate_limit_exceeded") {
    return "OpenAI is receiving requests too quickly. Wait a little and try again.";
  }
  if (status === 429) {
    return "OpenAI rate-limited this request. Check API usage and billing, then try again.";
  }

  return "K.E. Monitor's AI provider returned an error. Please try again later.";
}

async function runTool(name: string, rawArguments: string): Promise<unknown> {
  let args: unknown;
  try {
    args = JSON.parse(rawArguments);
  } catch {
    return { error: "Tool arguments were not valid JSON." };
  }

  if (!args || typeof args !== "object" || Array.isArray(args)) {
    return { error: "Tool arguments must be an object." };
  }

  switch (name) {
    case "get_business_summary": {
      const period = (args as Record<string, unknown>).period;
      if (
        period !== "today" &&
        period !== "this_week" &&
        period !== "this_month"
      ) {
        return { error: "Choose today, this_week, or this_month." };
      }
      return getBusinessSummary(period);
    }
    case "get_low_stock_items":
      return getLowStockItems();
    case "get_supplier_balances":
      return getSupplierBalances();
    case "get_open_cash_session":
      return getOpenCashSession();
    default:
      return { error: "This tool is not available." };
  }
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const owner = await prisma.user.findFirst({
    where: { id: session.userId, role: "OWNER", isActive: true },
    select: { id: true },
  });
  if (!owner) {
    return NextResponse.json({ error: "An active owner session is required." }, {
      status: 401,
    });
  }

  const settings = await prisma.businessSettings.findUniqueOrThrow({
    where: { id: "default" },
    select: { monitorEnabled: true },
  });
  if (!settings.monitorEnabled) {
    return NextResponse.json(
      { error: "K.E. Monitor is disabled in Settings." },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, {
      status: 400,
    });
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "Request body must be an object." }, {
      status: 400,
    });
  }
  const rawMessages = (body as Record<string, unknown>).messages;
  if (
    !Array.isArray(rawMessages) ||
    rawMessages.length === 0 ||
    rawMessages.length > 12
  ) {
    return NextResponse.json({ error: "Send between 1 and 12 chat messages." }, {
      status: 400,
    });
  }

  const messages: ClientMessage[] = [];
  for (const message of rawMessages) {
    if (
      !message ||
      typeof message !== "object" ||
      Array.isArray(message) ||
      !("role" in message) ||
      !("content" in message) ||
      (message.role !== "user" && message.role !== "assistant") ||
      typeof message.content !== "string" ||
      message.content.length === 0 ||
      message.content.length > 3000
    ) {
      return NextResponse.json(
        { error: "Each message must have a valid role and contain 1–3000 characters." },
        { status: 400 }
      );
    }
    messages.push({ role: message.role, content: message.content });
  }

  if (messages[messages.length - 1]?.role !== "user") {
    return NextResponse.json({ error: "The latest message must be from the user." }, {
      status: 400,
    });
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "K.E. Monitor is not configured. Add OPENAI_API_KEY to the server environment." },
      { status: 503 }
    );
  }

  const conversation: unknown[] = [
    { role: "system", content: SYSTEM_PROMPT },
    ...messages,
  ];
  const model = process.env.OPENAI_MODEL || "gpt-4o-mini";

  for (let round = 0; round < 4; round += 1) {
    let response: Response;
    try {
      response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          messages: conversation,
          tools: TOOLS,
          tool_choice: "auto",
          parallel_tool_calls: false,
          max_completion_tokens: 700,
          temperature: 0.2,
        }),
        signal: AbortSignal.timeout(30_000),
      });
    } catch {
      return NextResponse.json(
        { error: "K.E. Monitor could not connect to its AI provider. Please try again." },
        { status: 502 }
      );
    }

    if (!response.ok) {
      let providerError: OpenAIErrorResponse = {};
      try {
        providerError = (await response.json()) as OpenAIErrorResponse;
      } catch {
        providerError = {};
      }
      return NextResponse.json(
        { error: getProviderErrorMessage(response.status, providerError) },
        { status: 502 }
      );
    }

    let completion: OpenAIResponse;
    try {
      completion = (await response.json()) as OpenAIResponse;
    } catch {
      return NextResponse.json(
        { error: "K.E. Monitor received an invalid response from its AI provider." },
        { status: 502 }
      );
    }

    const assistantMessage = completion.choices?.[0]?.message;
    if (!assistantMessage || assistantMessage.role !== "assistant") {
      return NextResponse.json(
        { error: "K.E. Monitor did not receive a usable response. Please try again." },
        { status: 502 }
      );
    }

    if (!assistantMessage.tool_calls?.length) {
      if (!assistantMessage.content?.trim()) {
        return NextResponse.json(
          { error: "K.E. Monitor returned an empty answer. Please try again." },
          { status: 502 }
        );
      }
      return NextResponse.json({ answer: assistantMessage.content });
    }

    if (assistantMessage.tool_calls.length > 3) {
      return NextResponse.json(
        { error: "K.E. Monitor requested too many data lookups. Please narrow your question." },
        { status: 502 }
      );
    }

    conversation.push(assistantMessage);
    for (const toolCall of assistantMessage.tool_calls) {
      if (
        toolCall.type !== "function" ||
        typeof toolCall.id !== "string" ||
        typeof toolCall.function?.name !== "string" ||
        typeof toolCall.function.arguments !== "string"
      ) {
        return NextResponse.json(
          { error: "K.E. Monitor requested an invalid data lookup." },
          { status: 502 }
        );
      }
      let result: unknown;
      try {
        result = await runTool(
          toolCall.function.name,
          toolCall.function.arguments
        );
      } catch (error) {
        console.error(
          "K.E. Monitor business data lookup failed:",
          error instanceof Error ? error.name : "Unknown error"
        );
        return NextResponse.json(
          { error: "Business data could not be loaded. Please try again." },
          { status: 500 }
        );
      }
      conversation.push({
        role: "tool",
        tool_call_id: toolCall.id,
        content: JSON.stringify(result),
      });
    }
  }

  return NextResponse.json(
    { error: "K.E. Monitor reached its data lookup limit. Please ask a more focused question." },
    { status: 502 }
  );
}
