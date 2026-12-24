import { afterEach, beforeEach, expect, it, vi } from "vitest";

const base = vi.hoisted(() => new Map<string, unknown>());
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({
  reglage: async (cle: string) => base.get(cle) ?? null,
  regler: async (cle: string, v: unknown) => { base.set(cle, v); },
  nuitDu: async () => null,
  tousLesMoments: async () => [],
}));

const ICS = "BEGIN:VCALENDAR\r\nEND:VCALENDAR";
const reseau = vi.fn();
let ade: typeof import("@/lib/agenda").ade;

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-01-04T08:00:00Z") });
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubEnv("ADE_ICS_URL", "https://ade.test/ics");
  vi.stubGlobal("fetch", reseau);
  reseau.mockReset();
  base.clear();
  vi.resetModules(); // le dernier échec est gardé en mémoire dans le module
  ({ ade } = await import("@/lib/agenda"));
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

const panne = () => reseau.mockImplementation(async () => { throw new Error("panne"); });
const marche = () => reseau.mockImplementation(async () => new Response(ICS));

it("garde le message d'erreur pendant la minute qui suit un échec, sans rappeler ADE", async () => {
  panne();
  const { erreur } = await ade(true);
  expect(erreur).toMatch(/ADE ne répond pas/);
  vi.advanceTimersByTime(59e3);
  expect((await ade()).erreur).toBe(erreur);
  expect(reseau).toHaveBeenCalledTimes(1);
});

it("montre l'erreur après Actualiser même si le cache a moins d'une heure", async () => {
  marche();
  await ade();
  panne();
  await ade(true);
  expect(await ade()).toMatchObject({ ics: ICS, erreur: expect.stringMatching(/ADE ne répond pas/) });
});

it("efface l'erreur dès qu'un import réussit", async () => {
  panne();
  await ade(true);
  marche();
  expect((await ade(true)).erreur).toBeNull();
  expect((await ade()).erreur).toBeNull();
});
