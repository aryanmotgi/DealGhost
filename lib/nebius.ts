import OpenAI from "openai";

const client = new OpenAI({
  apiKey: process.env.AI_API_KEY!,
  baseURL: process.env.AI_BASE_URL,
});

export const model = process.env.AI_MODEL ?? "gemini-2.0-flash";

export default client;

// Run N prompts in parallel and return all results
export async function parallelComplete(
  prompts: { system: string; user: string }[]
): Promise<string[]> {
  const results = await Promise.all(
    prompts.map((p) =>
      client.chat.completions.create({
        model,
        messages: [
          { role: "system", content: p.system },
          { role: "user", content: p.user },
        ],
        response_format: { type: "json_object" },
      })
    )
  );
  return results.map((r) => r.choices[0].message.content ?? "{}");
}

export async function complete(system: string, user: string): Promise<string> {
  const res = await client.chat.completions.create({
    model,
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
    response_format: { type: "json_object" },
  });
  return res.choices[0].message.content ?? "{}";
}
