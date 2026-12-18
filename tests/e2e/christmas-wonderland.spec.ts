import "dotenv/config";
import { expect, test } from "@playwright/test";
import { createPrismaClientForUrl } from "../../src/lib/db/prisma";
import { seedDatabase } from "../../src/lib/db/seed-runner";
import { hashPassword } from "../../src/lib/security/password";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
if (!testDatabaseUrl || !testDatabaseUrl.toLowerCase().includes("test")) {
  throw new Error("Safety abort: TEST_DATABASE_URL must point to a dedicated test database.");
}

const prisma = createPrismaClientForUrl(testDatabaseUrl);

async function resetAndSeedForE2E(): Promise<void> {
  await prisma.$transaction([
    prisma.adminSession.deleteMany(),
    prisma.administrator.deleteMany(),
    prisma.contribution.deleteMany(),
    prisma.assignment.deleteMany(),
    prisma.participant.deleteMany(),
    prisma.game.deleteMany(),
  ]);

  await seedDatabase(prisma);
  const passwordHash = await hashPassword("E2EAdminPass!2026");
  await prisma.administrator.create({
    data: {
      username: "e2eadmin",
      passwordHash,
    },
  });
}

test.afterAll(async () => {
  await prisma.$disconnect();
});

test.describe("Christmas Wonderland — Real Browser End-to-End QA (Phase 11)", () => {
  test("Full lifecycle (N=3): Admin login -> config -> 3 registrations -> N+1 block -> private letters & ornaments -> cross-browser sync -> pre-reveal lock -> reveal open -> admin reset", async ({
    browser,
    baseURL,
  }) => {
    await resetAndSeedForE2E();

    const adminContext = await browser.newContext();
    const adminPage = await adminContext.newPage();
    const pageErrors: string[] = [];
    adminPage.on("pageerror", (err) => pageErrors.push(err.message));

    // 1. Verify security headers on /
    const homeResp = await adminPage.goto("/");
    expect(homeResp?.status()).toBe(200);
    const headers = homeResp?.headers() ?? {};
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");

    // 2. Admin login & game configuration (N = 3, future reveal)
    await adminPage.goto("/admin/login");
    await adminPage.getByLabel("Username").fill("e2eadmin");
    await adminPage.getByLabel("Password").fill("E2EAdminPass!2026");
    await adminPage.getByRole("button", { name: /Sign In/i }).click();
    await adminPage.waitForURL("**/admin");

    await adminPage.getByLabel(/Total Participants/i).fill("3");
    await adminPage.getByLabel(/Christmas Reveal Date/i).fill("2030-12-25T18:30");
    await adminPage.getByRole("button", { name: /Save Configuration|Open Registration/i }).click();
    await expect(adminPage.getByText(/REGISTRATION OPEN/i).first()).toBeVisible();

    // 3. Register 3 participants across 3 independent browser contexts
    const names = ["Godwin", "Clara", "Mateo"] as const;
    const contexts = await Promise.all(names.map(() => browser.newContext()));
    const pages = await Promise.all(contexts.map((ctx) => ctx.newPage()));

    // First participant registers & tests case-insensitive duplicate conflict
    await pages[0]!.goto("/");
    await pages[0]!.getByLabel(/Your Name/i).fill("Godwin");
    await pages[0]!.getByRole("button", { name: "Join Christmas Wonderland" }).click();
    await expect(pages[0]!.getByText("Welcome, Godwin!")).toBeVisible();

    // Second browser attempts duplicate "  godwin  " -> blocked, then registers "Clara"
    await pages[1]!.goto("/");
    await pages[1]!.getByLabel(/Your Name/i).fill("  godwin  ");
    await pages[1]!.getByRole("button", { name: "Join Christmas Wonderland" }).click();
    await expect(pages[1]!.getByTestId("duplicate-name-alert")).toBeVisible();

    await pages[1]!.getByLabel(/Your Name/i).fill("Clara");
    await pages[1]!.getByRole("button", { name: "Join Christmas Wonderland" }).click();
    await expect(pages[1]!.getByText("Welcome, Clara!")).toBeVisible();

    // Third participant fills the final slot -> automatic registration closure!
    await pages[2]!.goto("/");
    await pages[2]!.getByLabel(/Your Name/i).fill("Mateo");
    await pages[2]!.getByRole("button", { name: "Join Christmas Wonderland" }).click();
    await expect(pages[2]!.getByTestId("post-registration-panel")).toBeVisible();

    // 4. Verify 4th visitor cannot register (API rejects with 409 REGISTRATION_CLOSED)
    const extraRes = await adminContext.request.post(`${baseURL}/api/participants/register`, {
      data: { name: "ExtraVisitor" },
    });
    expect(extraRes.status()).toBe(409);

    // 5. Each participant reloads, unseals their private assignment, writes letter & hangs ornament
    const assignedChildren = new Set<string>();
    const secretForRecipient = new Map<string, { message: string; alias: string; santa: string }>();
    const chosenDesigns = [
      "crimson-gold-bauble",
      "crimson-gold-bauble", // Verify duplicate ornament design reuse!
      "frost-crystal-teardrop",
    ] as const;

    for (let i = 0; i < names.length; i += 1) {
      const page = pages[i]!;
      const santaName = names[i]!;

      await page.reload();
      await expect(page.getByTestId("sealed-assignment-card")).toBeVisible();
      await page.getByRole("button", { name: /Reveal My Christmas Child/i }).click();

      const childName = (await page.getByTestId("assigned-child-name").textContent())?.trim() ?? "";
      expect(childName).not.toBe(santaName);
      expect(names).toContain(childName);
      assignedChildren.add(childName);

      const secretMessage = `E2E Magical Christmas wishes written for ${childName} by slot ${i}!`;
      const secretAlias = `PolarElf-${i + 1}`;
      secretForRecipient.set(childName, {
        message: secretMessage,
        alias: secretAlias,
        santa: santaName,
      });

      await page.getByRole("button", { name: /Write Christmas Letter/i }).click();
      await page.getByLabel("Your Christmas Letter").fill(secretMessage);
      await page.getByLabel("Secret Santa Alias (Signature)").fill(secretAlias);
      await page.getByRole("button", { name: "Save Letter Draft" }).click();
      await expect(page.getByTestId("message-editor-success")).toBeVisible();

      await page.getByRole("button", { name: /Choose Ornament & Hang on Tree/i }).click();
      await page.getByTestId(`ornament-option-${chosenDesigns[i]}`).click();
      await page
        .getByRole("button", { name: new RegExp(`Hang Ornament for ${childName}`) })
        .click();
      await expect(page.getByTestId("ornament-hung-celebration")).toBeVisible();
    }

    // Strict 1-to-1 bijection check across all 3 participants
    expect(assignedChildren.size).toBe(3);

    // 6. Cross-browser shared tree convergence & pre-reveal zero-leak check
    await pages[0]!.reload();
    await expect(pages[0]!.getByTestId("tree-ornament-counter")).toContainText(
      "3 / 3 Ornaments Placed"
    );

    const publicTreeRes = await adminContext.request.get(`${baseURL}/api/tree/ornaments`);
    const publicTreeText = await publicTreeRes.text();
    for (const entry of secretForRecipient.values()) {
      expect(publicTreeText).not.toContain(entry.message);
      expect(publicTreeText).not.toContain(entry.alias);
    }

    // Pre-reveal attempt to open Godwin's ornament fails strictly with 403 REVEAL_NOT_AVAILABLE
    const publicTreeJson = JSON.parse(publicTreeText);
    const godwinOrnament = publicTreeJson.data.ornaments.find(
      (o: { recipientName: string }) => o.recipientName === "Godwin"
    );
    expect(godwinOrnament).toBeTruthy();

    const preRevealOpenRes = await adminContext.request.get(
      `${baseURL}/api/ornaments/${godwinOrnament.id}/open`,
      { headers: { "x-participant-name": "Godwin" } }
    );
    expect(preRevealOpenRes.status()).toBe(403);

    // 7. Controlled Reveal Activation -> move game reveal_at 5 seconds into the past in DB
    await prisma.game.updateMany({
      where: { status: { not: "RESET" } },
      data: { revealAt: new Date(Date.now() - 5_000) },
    });

    await pages[0]!.reload();
    await expect(pages[0]!.getByTestId("reveal-live-badge")).toBeVisible();
    await expect(pages[0]!.getByTestId("personal-reveal-cta")).toBeVisible();

    // Attempting to click Clara's ornament stays locked
    const claraOrnament = publicTreeJson.data.ornaments.find(
      (o: { recipientName: string }) => o.recipientName === "Clara"
    );
    await pages[0]!.getByTestId(`ornament-pill-${claraOrnament.id}`).click();
    await expect(pages[0]!.getByTestId("ornament-interaction-toast")).toContainText(
      "This ornament belongs to Clara."
    );
    await expect(pages[0]!.getByTestId("letter-reveal-modal")).toBeHidden();

    // Opening Godwin's own personal ornament unveils the luxury parchment Christmas Letter!
    await pages[0]!.getByTestId("open-my-ornament-button").click();
    await expect(pages[0]!.getByTestId("letter-reveal-modal")).toBeVisible();
    const expectedGodwinGift = secretForRecipient.get("Godwin")!;
    await expect(pages[0]!.getByTestId("revealed-letter-message")).toContainText(
      expectedGodwinGift.message
    );
    await expect(pages[0]!.getByTestId("revealed-letter-alias")).toContainText(
      expectedGodwinGift.alias
    );
    // Secret Santa's real name must NOT appear inside the modal!
    await expect(pages[0]!.getByTestId("letter-reveal-modal")).not.toContainText(
      expectedGodwinGift.santa
    );
    await pages[0]!.getByRole("button", { name: "Close Letter" }).click();
    await expect(pages[0]!.getByTestId("letter-reveal-modal")).toBeHidden();

    // 8. Admin Confirmation-Gated Reset back to fresh SETUP game
    await adminPage.reload();
    await adminPage.getByTestId("open-reset-dialog-button").click();
    const confirmResetBtn = adminPage.getByRole("button", {
      name: "Reset Christmas Wonderland",
    });
    await expect(confirmResetBtn).toBeDisabled();
    await adminPage
      .getByPlaceholder("RESET CHRISTMAS WONDERLAND")
      .fill("RESET CHRISTMAS WONDERLAND");
    await expect(confirmResetBtn).toBeEnabled();
    await confirmResetBtn.click();

    await expect(adminPage.getByTestId("reset-game-success")).toBeVisible();
    await expect(adminPage.getByText(/SETUP/i).first()).toBeVisible();

    // Verify clean tree after reset
    const postResetTree = await (
      await adminContext.request.get(`${baseURL}/api/tree/ornaments`)
    ).json();
    expect(postResetTree.data.ornaments).toHaveLength(0);

    expect(pageErrors).toEqual([]);

    await Promise.all([...contexts.map((c) => c.close()), adminContext.close()]);
  });

  test("Configurable participant limit N=5 works dynamically with zero hardcoded counts", async ({
    request,
    browser,
    baseURL,
  }) => {
    await resetAndSeedForE2E();

    const adminContext = await browser.newContext();
    const adminPage = await adminContext.newPage();
    await adminPage.goto("/admin/login");
    await adminPage.getByLabel("Username").fill("e2eadmin");
    await adminPage.getByLabel("Password").fill("E2EAdminPass!2026");
    await adminPage.getByRole("button", { name: /Sign In/i }).click();
    await adminPage.waitForURL("**/admin");

    await adminPage.getByLabel(/Total Participants/i).fill("5");
    await adminPage.getByLabel(/Christmas Reveal Date/i).fill("2030-12-25T18:30");
    await adminPage.getByRole("button", { name: /Save Configuration|Open Registration/i }).click();
    await expect(adminPage.getByText("0 / 5").first()).toBeVisible();

    const fiveNames = ["Alice", "Bob", "Charlie", "Diana", "Evelyn"];
    for (const name of fiveNames) {
      const res = await request.post(`${baseURL}/api/participants/register`, {
        data: { name },
      });
      expect(res.status()).toBe(201);
    }

    const sixth = await request.post(`${baseURL}/api/participants/register`, {
      data: { name: "Frank" },
    });
    expect(sixth.status()).toBe(409);

    const children = new Set<string>();
    for (const name of fiveNames) {
      const res = await request.get(`${baseURL}/api/participants/assignment`, {
        headers: { "x-participant-name": name },
      });
      expect(res.status()).toBe(200);
      const body = await res.json();
      expect(body.data.christmasChildName).not.toBe(name);
      children.add(body.data.christmasChildName);
    }
    expect(children.size).toBe(5);

    await adminContext.close();
  });

  test("Responsive layout (375px mobile, 768px tablet, 1440px desktop) and reduced-motion accessibility have zero horizontal overflow or runtime errors (F11.2)", async ({
    browser,
  }) => {
    await resetAndSeedForE2E();

    const viewports = [
      { name: "mobile", width: 375, height: 812 },
      { name: "tablet", width: 768, height: 1024 },
      { name: "desktop", width: 1440, height: 900 },
    ] as const;

    for (const vp of viewports) {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        reducedMotion: "reduce",
      });
      const page = await context.newPage();
      const errors: string[] = [];
      page.on("pageerror", (err) => errors.push(err.message));

      for (const route of ["/", "/admin/login"]) {
        await page.goto(route, { waitUntil: "networkidle" });
        const overflowPx = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth
        );
        expect(overflowPx, `Horizontal overflow on ${route} at ${vp.name}`).toBeLessThanOrEqual(2);
      }

      expect(errors, `Uncaught errors at ${vp.name}`).toEqual([]);
      await context.close();
    }
  });
});
