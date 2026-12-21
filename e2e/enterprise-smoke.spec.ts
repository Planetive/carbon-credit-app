import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

const api = process.env.E2E_API_URL || "http://127.0.0.1:8000";
const password = "synthetic-pass";
const stamp = Date.now();

type Session = { token: string; email: string };

async function signup(request: APIRequestContext, email: string): Promise<Session> {
  const response = await request.post(`${api}/auth/signup`, {
    data: { email, password, display_name: email.split("@")[0] },
  });
  expect(response.ok(), await response.text()).toBeTruthy();
  const body = await response.json();
  return { token: body.access_token, email };
}

async function login(request: APIRequestContext, email: string): Promise<Session> {
  const response = await request.post(`${api}/auth/login`, {
    data: { email, password },
  });
  expect(response.ok(), await response.text()).toBeTruthy();
  const body = await response.json();
  return { token: body.access_token, email };
}

async function createOrganization(request: APIRequestContext, token: string, name: string) {
  const response = await request.post(`${api}/api/v1/organizations`, {
    headers: { Authorization: `Bearer ${token}` },
    data: { name, description: null, parent_organization_id: null, is_original: true },
  });
  expect(response.ok(), await response.text()).toBeTruthy();
  return response.json() as Promise<{ id: string; name: string }>;
}

async function saveAnswers(request: APIRequestContext, token: string, answers: Record<string, unknown>) {
  const response = await request.put(`${api}/api/v1/organization/onboarding`, {
    headers: { Authorization: `Bearer ${token}` },
    data: { answers, confirm_legal_name: true },
  });
  expect(response.ok(), await response.text()).toBeTruthy();
  return response.json();
}

async function openWorkspace(page: Page, session: Session) {
  await page.goto("/login");
  await page.getByPlaceholder("Enter your email").fill(session.email);
  await page.getByPlaceholder("Enter your password").fill(password);
  await page.getByTestId("login-submit").click();
  await page.waitForURL((url) => !url.pathname.endsWith("/login"), { timeout: 20_000 });
  const notice = page.getByRole("button", { name: "Got it" });
  if (await notice.isVisible().catch(() => false)) await notice.click();
  await page.goto("/workspace");
  await page.waitForURL((url) => url.pathname === "/dashboard", { timeout: 20_000 });
  await page.goto("/workspace/admin");
  await expect(page.getByRole("heading", { name: "Organization Settings" })).toBeVisible({ timeout: 20_000 });
  await page.getByRole("tab", { name: "Setup & Preferences" }).click();
  await expect(page.getByText("Organization setup")).toBeVisible();
  await page.getByRole("link", { name: /organization setup/i }).click();
  await expect(page.getByText("PERSONALIZE YOUR WORKSPACE")).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("navigation", { name: "Application" })).toHaveCount(0);
  await page.goto("/workspace/admin");
  await page.getByRole("tab", { name: "Modules & Access" }).click();
  await expect(page.getByRole("heading", { name: "Module recommendations" })).toBeVisible();
}

async function switchOrganization(page: Page, name: string) {
  await page.locator("header").getByRole("button").last().click();
  await page.getByRole("menuitem", { name, exact: false }).click();
  await expect(page.getByRole("heading", { name: "Organization Settings" })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(name, { exact: true }).first()).toBeVisible({ timeout: 20_000 });
}

const baseAnswers = {
  legal_name: "Synthetic Persona Ltd",
  countries: ["PK"],
  secondary_industries: [],
  site_count: "organization",
  objectives: ["inventory"],
  burn_fuel: "yes",
  vehicles: "no",
  buy_electricity: "yes",
  buy_heat: "no",
  refrigerant: "no",
  value_chain: "no",
  reporting_year: 2025,
  consolidation: "whole_company",
  audiences: ["management"],
  data_on_hand: [],
};

test.describe("enterprise workspace smoke", () => {
  test("oil and gas keeps flaring unavailable", async ({ page, request }) => {
    const session = await signup(request, `oil.e1d2.${stamp}@example.com`);
    await createOrganization(request, session.token, "Synthetic Oil Ltd");
    await saveAnswers(request, session.token, {
      ...baseAnswers,
      legal_name: "Synthetic Oil Ltd",
      customer_type: "corporate_operator",
      primary_industry: "oil_and_gas",
      flare: "yes",
    });
    await openWorkspace(page, session);
    await expect(page.getByText("Flaring and venting").first()).toBeVisible();
    await expect(page.getByText("Not available yet").first()).toBeVisible();
    await expect(page.getByRole("link", { name: "Open" }).filter({ hasText: "Open" })).toHaveCount(0);
  });

  test("technology does not treat process equipment as applicable", async ({ page, request }) => {
    const session = await signup(request, `tech.e1d2.${stamp}@example.com`);
    await createOrganization(request, session.token, "Synthetic Technology Ltd");
    await saveAnswers(request, session.token, {
      ...baseAnswers,
      legal_name: "Synthetic Technology Ltd",
      customer_type: "corporate_operator",
      primary_industry: "technology",
      burn_fuel: "not_applicable",
      buy_electricity: "yes",
    });
    await openWorkspace(page, session);
    await expect(page.getByText("Purchased electricity").first()).toBeVisible();
    await expect(page.getByText("Market-based electricity").first()).toBeVisible();
    await expect(page.getByText("sf6", { exact: false })).toHaveCount(0);
  });

  test("agriculture marks farming methods unavailable", async ({ page, request }) => {
    const session = await signup(request, `farm.e1d2.${stamp}@example.com`);
    await createOrganization(request, session.token, "Synthetic Farm Ltd");
    await saveAnswers(request, session.token, {
      ...baseAnswers,
      legal_name: "Synthetic Farm Ltd",
      customer_type: "corporate_operator",
      primary_industry: "agriculture",
      farming: "yes",
      buy_electricity: "unknown",
    });
    await openWorkspace(page, session);
    await expect(page.getByText("Fertilizer").first()).toBeVisible();
    await expect(page.getByText("Not available yet").first()).toBeVisible();
  });

  test("mixed grants separate corporate, financial, and combined access", async ({ page, request }) => {
    const adminKey = process.env.E1_ADMIN_KEY || "";
    test.skip(!adminKey, "Local administrator key was not provided to this run");
    const admin = await login(request, "chemical.e1b1@example.com");
    const session = await signup(request, `mixed.e1d2.${stamp}@example.com`);
    const corporateName = `Mixed Corporate ${stamp}`;
    const financeName = `Mixed Finance ${stamp}`;
    const bothName = `Mixed Both ${stamp}`;
    const shared = {
      ...baseAnswers,
      customer_type: "mixed",
      primary_industry: "financial_services",
      secondary_industries: ["chemical_manufacturing"],
      lend: "yes",
      pta: "yes",
      burn_fuel: "yes",
    };
    const corporateOrg = await createOrganization(request, session.token, corporateName);
    await saveAnswers(request, session.token, { ...shared, legal_name: corporateName });
    const financeOrg = await createOrganization(request, session.token, financeName);
    await saveAnswers(request, session.token, { ...shared, legal_name: financeName });
    const bothOrg = await createOrganization(request, session.token, bothName);
    await saveAnswers(request, session.token, { ...shared, legal_name: bothName });

    async function grant(organizationId: string, moduleCode: string) {
      const response = await request.put(`${api}/api/v1/platform/organizations/${organizationId}/modules/${moduleCode}`, {
        headers: { Authorization: `Bearer ${admin.token}`, "X-Admin-Key": adminKey },
        data: { enabled: true, review_note: "Synthetic acceptance grant", actor: "ignored-caller" },
      });
      expect(response.ok(), await response.text()).toBeTruthy();
    }

    await grant(corporateOrg.id, "corporate_stationary");
    await grant(financeOrg.id, "pcaf_financed");
    await grant(bothOrg.id, "corporate_stationary");
    await grant(bothOrg.id, "pcaf_financed");

    await openWorkspace(page, session);
    await expect(page.getByText("Own operations")).toBeVisible();
    await expect(page.getByText("Open financed emissions")).toBeVisible();

    await switchOrganization(page, financeName);
    await expect(page.getByText("Open financed emissions")).toBeVisible();
    await expect(page.getByText("Own operations")).toHaveCount(0);

    await switchOrganization(page, corporateName);
    await expect(page.getByText("Own operations")).toBeVisible();
    await expect(page.getByText("Open financed emissions")).toHaveCount(0);
    await expect(page.getByText("PTA process emissions").first()).toBeVisible();
  });

  test("an unrelated account does not see another organization's draft", async ({ page, request }) => {
    const owner = await login(request, "chemical.e1b1@example.com");
    const profile = await request.get(`${api}/api/v1/me/profile`, {
      headers: { Authorization: `Bearer ${owner.token}` },
    });
    expect(profile.ok()).toBeTruthy();
    const organizationId = (await profile.json()).current_organization_id as string;
    await page.goto("/login");
    await page.getByPlaceholder("Enter your email").fill(owner.email);
    await page.getByPlaceholder("Enter your password").fill(password);
    await page.getByTestId("login-submit").click();
    await page.waitForURL((url) => !url.pathname.endsWith("/login"));
    const secret = "Confidential chemical boundary note e1d2";
    await page.evaluate(
      ({ organizationId, secret }) => {
        localStorage.setItem(
          `esg_boundary_settings_ui_v2:${organizationId}`,
          JSON.stringify({ version: 2, notes: secret, coverage: [] }),
        );
      },
      { organizationId, secret },
    );
    await page.locator("header").getByRole("button").last().click();
    await page.getByRole("menuitem", { name: "Logout" }).click();
    await page.waitForURL((url) => url.pathname === "/" || url.pathname.endsWith("/login"), { timeout: 20_000 });
    const stranger = await signup(request, `stranger.e1d2.${stamp}@example.com`);
    await page.goto("/login");
    await page.getByPlaceholder("Enter your email").fill(stranger.email);
    await page.getByPlaceholder("Enter your password").fill(password);
    await page.getByTestId("login-submit").click();
    await page.waitForURL((url) => !url.pathname.endsWith("/login"));
    await page.goto("/esg-management/boundary-setting");
    await expect(page.getByText(secret)).toHaveCount(0);
  });
});
