import { z } from "zod";

/** Where the test cases come from (REQ-CASE-001). Stored in cases/SOURCE.json. */
const caseSourceSchema = z.object({
  repo: z.string().regex(/^[\w.-]+\/[\w.-]+$/),
  commit: z.string().regex(/^[0-9a-f]{40}$/, "must be a full 40-character commit SHA"),
  dir: z.string().regex(/^[\w-]+$/),
  files: z.array(z.string().regex(/^[\w-]+\.yaml$/)).min(1),
});

export type CaseSource = z.infer<typeof caseSourceSchema>;

export const parseCaseSource = (data: unknown): CaseSource => caseSourceSchema.parse(data);

export const rawFileUrl = (source: CaseSource, file: string): string =>
  `https://raw.githubusercontent.com/${source.repo}/${source.commit}/${source.dir}/${file}`;
