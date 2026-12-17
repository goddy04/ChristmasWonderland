import readline from "node:readline";
import { hashPassword, MIN_ADMIN_PASSWORD_LENGTH } from "../src/lib/security/password";

async function readPasswordFromStdin(): Promise<string> {
  if (!process.stdin.isTTY) {
    const chunks: Buffer[] = [];
    for await (const chunk of process.stdin) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
    }
    return Buffer.concat(chunks).toString("utf8").trim();
  }

  return new Promise((resolve, reject) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stderr,
      terminal: true,
    });

    process.stderr.write(
      `Enter administrator password (min ${MIN_ADMIN_PASSWORD_LENGTH} characters): `
    );

    // Mask typed characters on interactive terminals
    const originalWrite = (rl as unknown as { _writeToOutput: (s: string) => void })._writeToOutput;
    (rl as unknown as { _writeToOutput: (s: string) => void })._writeToOutput = (
      stringToWrite: string
    ) => {
      if (stringToWrite.includes("\r") || stringToWrite.includes("\n")) {
        originalWrite.call(rl, stringToWrite);
      } else {
        originalWrite.call(rl, "*");
      }
    };

    rl.question("", (answer) => {
      rl.close();
      process.stderr.write("\n");
      resolve(answer.trim());
    });

    rl.on("error", reject);
  });
}

async function main(): Promise<void> {
  const password = await readPasswordFromStdin();
  const hashed = await hashPassword(password);
  process.stdout.write(`${hashed}\n`);
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "Failed to hash password.";
  process.stderr.write(`Error: ${message}\n`);
  process.exitCode = 1;
});
