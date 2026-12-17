import "dotenv/config";
import readline from "node:readline";
import { requireDatabaseEnv } from "../src/lib/config/env";
import { createPrismaClientForUrl } from "../src/lib/db/prisma";
import { hashPassword, MIN_ADMIN_PASSWORD_LENGTH } from "../src/lib/security/password";

function promptLine(question: string, mask: boolean): Promise<string> {
  return new Promise((resolve, reject) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stderr,
      terminal: true,
    });

    process.stderr.write(question);

    if (mask) {
      const originalWrite = (rl as unknown as { _writeToOutput: (s: string) => void })
        ._writeToOutput;
      (rl as unknown as { _writeToOutput: (s: string) => void })._writeToOutput = (
        stringToWrite: string
      ) => {
        if (stringToWrite.includes("\r") || stringToWrite.includes("\n")) {
          originalWrite.call(rl, stringToWrite);
        } else {
          originalWrite.call(rl, "*");
        }
      };
    }

    rl.question("", (answer) => {
      rl.close();
      if (mask) {
        process.stderr.write("\n");
      }
      resolve(answer.trim());
    });

    rl.on("error", reject);
  });
}

async function main(): Promise<void> {
  const rawUsername = (await promptLine("Administrator username [admin]: ", false)) || "admin";
  const normalizedUsername = rawUsername.trim().toLowerCase();

  if (normalizedUsername.length < 3 || normalizedUsername.length > 64) {
    throw new Error("Administrator username must be between 3 and 64 characters.");
  }

  const password = await promptLine(
    `Administrator password (min ${MIN_ADMIN_PASSWORD_LENGTH} characters): `,
    true
  );
  const confirm = await promptLine("Confirm administrator password: ", true);

  if (password !== confirm) {
    throw new Error("Passwords do not match.");
  }

  const passwordHash = await hashPassword(password);
  const { databaseUrl } = requireDatabaseEnv();
  const prisma = createPrismaClientForUrl(databaseUrl);

  try {
    await prisma.administrator.upsert({
      where: { username: normalizedUsername },
      create: {
        username: normalizedUsername,
        passwordHash,
      },
      update: {
        passwordHash,
      },
    });
    process.stdout.write(
      `Administrator account "${normalizedUsername}" provisioned securely in PostgreSQL.\n`
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "Failed to bootstrap administrator.";
  process.stderr.write(`Error: ${message}\n`);
  process.exitCode = 1;
});
