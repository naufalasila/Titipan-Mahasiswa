import { expect, test, type Page } from "@playwright/test";
import type { Job, Room } from "../src/lib/api";

const jobs: Job[] = [
  { id: 21, summary: "Cetak materi praktikum", owner: "bima", area: "Koperasi kampus", kind: "cetak", deadline: "2027-02-20T08:30:00Z", tip: 4500, state: "terbuka", roomId: 0, runner: "" },
  { id: 22, summary: "Ambil buku pesanan", owner: "citra", area: "Perpustakaan", kind: "umum", deadline: "2027-02-20T09:00:00Z", tip: 6000, state: "terbuka", roomId: 0, runner: "" },
];

async function fixture(page: Page) {
  let user = "";
  const room: Room = { ...jobs[0], owner: "ayu", roomId: 1, runner: "bima", state: "serah_terima", revision: 1, proposer: "bima", ownerOK: true, runnerOK: true, details: "Ambil dua lembar di koperasi. Bertemu di lobi setelah kelas.", finalTip: 4500 };
  await page.route("**/api/**", route => {
    const request = route.request(), url = new URL(request.url());
    switch (`${request.method()} ${url.pathname}`) {
      case "GET /api/me": return route.fulfill({ json: { user } });
      case "POST /api/login": user = "ayu"; return route.fulfill({ json: { user } });
      case "GET /api/jobs": return route.fulfill({ json: url.searchParams.get("scope") === "mine" ? [
        room, {...room,id:23,roomId:2,state:"selesai",summary:"Cetak modul selesai"},
        {...room,id:24,roomId:3,kind:"umum",state:"selesai",summary:"Pengambilan buku selesai"},
      ] : jobs });
      case "GET /api/rooms/1": return route.fulfill({ json: room });
      case "GET /api/rooms/1/messages": return route.fulfill({ json: [
        { id: 2, sender: "ayu", body: "Baik, kita bertemu di lobi.", createdAt: "2027-02-20T07:43:00Z", hasProof: false },
        { id: 1, sender: "bima", body: "Hasil cetaknya sudah siap diambil.", createdAt: "2027-02-20T07:42:00Z", hasProof: false },
      ] });
      default: throw Error(`Permintaan di luar fixture: ${request.method()} ${url.pathname}`);
    }
  });
}

for (const width of [320, 390]) {
  test(`tata letak ${width}px dari login sampai serah terima`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 640 });
    await fixture(page);
    async function checkLayout(name: string) {
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      if (width === 390) {
        await page.evaluate(async () => {
          await new Promise(resolve => requestAnimationFrame(resolve));
          await Promise.all(document.querySelector("nav")?.getAnimations({ subtree: true }).map(animation => animation.finished) ?? []);
        });
        await page.screenshot({ path: info.outputPath(`${name}.png`) });
      }
    }
    await page.goto("/");
    await page.getByRole("link",{name:"Masuk",exact:true}).click();
    await expect(page.getByRole("heading", { name: "Masuk dengan email" })).toBeVisible();
    await checkLayout("login");
    await page.getByLabel("Email",{exact:true}).fill("ayu@example.invalid");
    await page.getByLabel("Kata sandi").fill("kata sandi fixture");
    await page.getByRole("button", { name: "Masuk",exact:true }).click();
    const nav = page.getByRole("navigation", { name: "Navigasi utama" });
    await expect(page.locator("article")).toHaveCount(2);
    await expect(page.getByRole("button",{name:"Riwayat",exact:true})).toHaveCount(0);
    const [a, b] = await page.locator("article").evaluateAll(nodes => nodes.map(n => n.getBoundingClientRect().top));
    expect(a === b).toBe(width === 390);
    await checkLayout("papan");
    await page.getByRole("button", { name: "Titip cetak" }).click();
    await expect(page.locator("article")).toHaveCount(1);
    await nav.getByRole("link", { name: "Pasang" }).click();
    await expect(page.getByLabel("Ringkasan")).toBeVisible();
    await checkLayout("pasang");
    await page.getByLabel("Ringkasan").fill("Contoh tampilan formulir");
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const submit = await page.getByRole("button", { name: "Pasang ke papan" }).boundingBox();
    const bar = await nav.boundingBox();
    expect(submit!.y + submit!.height).toBeLessThan(bar!.y);
    await nav.getByRole("link", { name: "Aktivitas" }).click();
    await expect(page.getByRole("region",{name:"Riwayat selesai"})).toContainText("Tidak ada foto penyelesaian");
    const conversation = page.locator("article").filter({hasText:"Cetak materi praktikum"}).getByRole("link", { name: "Buka percakapan" });
    await expect(conversation).toBeVisible();
    await checkLayout("aktivitas");
    const shortcuts = page.getByRole("group",{name:"Filter aktivitas"}).getByRole("button");
    await expect(shortcuts).toHaveText(["Semua","Titip cetak","Umum","Riwayat"]);
    const cardTitles = page.locator("article h3");
    await page.getByRole("button",{name:"Riwayat",exact:true}).click();
    await expect(page.getByRole("button",{name:"Riwayat",pressed:true})).toBeVisible();
    await expect(page.getByRole("heading",{name:"Daftar aktivitas"})).toHaveCount(0);
    await expect(cardTitles).toHaveText(["Cetak modul selesai","Pengambilan buku selesai"]);
    await checkLayout("filter-riwayat");
    await page.getByRole("button",{name:"Umum",exact:true}).click();
    await expect(cardTitles).toHaveText(["Pengambilan buku selesai"]);
    await page.getByRole("button",{name:"Titip cetak",exact:true}).click();
    await expect(cardTitles).toHaveText(["Cetak materi praktikum","Cetak modul selesai"]);
    await page.getByRole("button",{name:"Semua",exact:true}).click();
    await expect(cardTitles).toHaveText(["Cetak materi praktikum","Cetak modul selesai","Pengambilan buku selesai"]);
    await conversation.click();
    await expect(nav).toHaveCount(0);
    await expect(page.getByText("Baik, kita bertemu di lobi.")).toBeVisible();
    await page.getByText("Rincian & kesepakatan", { exact: true }).click();
    await expect(page.getByText("Disetujui kedua pihak.")).toBeVisible();
    await checkLayout("chat");
    await expect(page.getByRole("button", { name: "Selesaikan" })).toHaveCount(0);
    await expect(page.getByText("Chat privat · Serah terima")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(page.viewportSize()!.height);
  });
}
