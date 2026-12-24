import { spawn } from "node:child_process";

/**
 * Registers a project on the local app with a token we chose (REQ-SEED-001), by running the app's
 * own `project:register` script through RADAR_REGISTER_CMD. The token travels in the environment,
 * never on the command line. `databaseUrl` picks another copy of the app (REQ-SEED-007).
 */
export async function registerProject(command: string, project: { name: string; slug: string; token: string }, databaseUrl?: string): Promise<void> {
  if (!/^[a-z0-9-]+$/.test(project.slug)) throw new Error(`Invalid project slug: ${project.slug}`);
  const quotedName = `'${project.name.replaceAll("'", "'\\''")}'`;
  const child = spawn(`${command} ${quotedName} ${project.slug}`, {
    shell: true,
    env: { ...process.env, FLAKY_RADAR_TOKEN: project.token, ...(databaseUrl ? { DATABASE_URL: databaseUrl } : {}) },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  child.stdout.on("data", (chunk: Buffer) => (output += chunk.toString()));
  child.stderr.on("data", (chunk: Buffer) => (output += chunk.toString()));
  const code = await new Promise<number | null>((resolve, reject) => {
    child.on("error", reject);
    child.on("close", resolve);
  });
  if (code !== 0) throw new Error(`Registering project ${project.slug} failed (exit ${code}):\n${output}`);
}
