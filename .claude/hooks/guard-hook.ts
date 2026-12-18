/**
 * Claude Code PreToolUse hook (REQ-GUARD-006). Reads the tool call on stdin and blocks a Write,
 * Edit or MultiEdit whose new text breaks a guardrail. Exit code 2 sends stderr back to Claude.
 */
import { relative } from "node:path";
import { z } from "zod";
import { checkSource, formatViolations } from "../../src/lib/guardrails.ts";

const hookInput = z.object({
  tool_name: z.string(),
  tool_input: z.object({
    file_path: z.string().optional(),
    content: z.string().optional(),
    new_string: z.string().optional(),
    edits: z.array(z.object({ new_string: z.string() })).optional(),
  }),
});

async function readStdin(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks).toString("utf8");
}

async function main(): Promise<void> {
  const parsed = hookInput.safeParse(JSON.parse(await readStdin()));
  if (!parsed.success || !parsed.data.tool_input.file_path) return;

  const { file_path: filePath, content, new_string: newString, edits } = parsed.data.tool_input;
  const path = relative(process.env.CLAUDE_PROJECT_DIR ?? process.cwd(), filePath);
  const newText = [content, newString, ...(edits ?? []).map((e) => e.new_string)].filter((t) => t !== undefined).join("\n");

  const violations = checkSource(newText, path);
  if (violations.length === 0) return;
  console.error(
    `Blocked by the test guardrails in docs/requirements.md. Line numbers are within the new text.\n${formatViolations(path, violations)}`,
  );
  process.exit(2);
}

main().catch((error: unknown) => {
  // Exit 1 shows the error without blocking, so a broken hook cannot lock Claude out of every file.
  // CI still runs the same checks with `npm run guard`.
  console.error(`guard-hook failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
