import { google } from "@ai-sdk/google";
import { convertToModelMessages, streamText } from "ai";

export const maxDuration = 30;

async function fetchFromCSE(query: string): Promise<string> {
  try {
    const response = await fetch(
      `https://www.googleapis.com/customsearch/v1?q=${encodeURIComponent(query)}&key=${process.env.GOOGLE_API_KEY}&cx=${process.env.GOOGLE_CSE_ID}`
    );
    const data: Record<string, unknown> = await response.json();

    if (data.items && Array.isArray(data.items)) {
      return (data.items as any[])
        .slice(0, 5)
        .map((item: any, i: number) => `${i + 1}. ${item.title} - ${item.link}`)
        .join("\n");
    } else {
      return "No search results found.";
    }
  } catch (error) {
    console.error("Error fetching CSE results:", error);
    return "Failed to fetch search results.";
  }
}

export async function POST(req: Request) {
  const { messages }: { messages: any[] } = await req.json();

  // Get real system date and time
  const now = new Date();
  const currentDateTime = now.toLocaleString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  // Custom system prompt
  const systemMessage = {
    role: "system" as const,
    content: `You are a helpful AI assistant. 
Your name is Zephyr, and you were created by Mohammad Rayyan Ali.
The current date and time is: ${currentDateTime}.
Always use this date/time when answering related questions.`,
  };

  // Check if last user message needs a web search
  const lastMessage = messages[messages.length - 1]?.content || "";
  let searchResults = "";

  if (/news|latest|update|who|what|movie|song|release|time|date/i.test(lastMessage)) {
    searchResults = await fetchFromCSE(lastMessage);
  }

  const result = await streamText({
    model: google("gemini-2.0-flash"),
    messages: [
      systemMessage,
      ...convertToModelMessages(messages),
      ...(searchResults ? [{ role: "system" as const, content: `Search results:\n${searchResults}` }] : []),
    ],
  });

  return result.toUIMessageStreamResponse();
}