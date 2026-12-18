import { test, expect } from "@playwright/test";

test("anggota mengedit profil dari avatar di ponsel", async ({page},info)=>{
  await page.setViewportSize({width:360,height:800});
  await page.goto("/profile");
  await expect(page.getByRole("link",{name:"Masuk",exact:true})).toBeVisible();
  await expect(page.getByLabel("Nama tampilan")).toHaveCount(0);
  const password="kata sandi untuk fixture";
  const response=await page.request.post("/api/register",{headers:{"X-Titipan-Request":"1"},data:{name:"Ayu Uji",email:`profil-${Date.now()}@example.invalid`,password}});
  expect(response.status()).toBe(204);
  await page.goto("/aktivitas");
  const avatar=page.getByRole("link",{name:/Buka profil/});
  await expect(avatar).toHaveText("A");
  await avatar.click();
  await expect(page).toHaveURL(/\/profile$/);
  await expect(page.getByRole("navigation",{name:"Navigasi utama"}).getByRole("link")).toHaveCount(3);
  await page.getByLabel("Nama tampilan").fill("Dina Uji");
  await page.getByRole("button",{name:"Simpan nama"}).click();
  await expect(avatar).toHaveAccessibleName("Buka profil Dina Uji");
  await expect(avatar).toHaveText("D");
  const png=await page.evaluate(()=>{
    const canvas=document.createElement("canvas");canvas.width=canvas.height=120;
    const g=canvas.getContext("2d")!;g.fillStyle="#014e6d";g.fillRect(0,0,120,120);
    g.fillStyle="#d1effc";g.beginPath();g.arc(60,60,30,0,Math.PI*2);g.fill();
    return canvas.toDataURL("image/png").split(",")[1];
  });
  await page.getByLabel("Foto profil").setInputFiles({name:"fixture.png",mimeType:"image/png",buffer:Buffer.from(png,"base64")});
  await page.getByRole("button",{name:"Simpan foto"}).click();
  await expect(page.getByRole("status")).toContainText("Foto profil disimpan");
  await page.reload();
  await expect(page.getByLabel("Nama tampilan")).toHaveValue("Dina Uji");
  await expect.poll(()=>avatar.locator("img").evaluate(el=>(el as HTMLImageElement).naturalWidth)).toBe(120);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.screenshot({path:info.outputPath("profil-mobile-fixture.png")});
  await page.route("**/api/profile/photo?*",r=>r.abort());
  await page.reload();
  await expect(avatar).toHaveText("D");
  await page.getByLabel("Kata sandi saat ini").fill(password);
  await page.getByLabel("Kata sandi baru",{exact:false}).first().fill("kata sandi pengganti fixture");
  await page.getByLabel("Konfirmasi kata sandi baru").fill("kata sandi pengganti fixture");
  await page.getByRole("button",{name:"Simpan kata sandi"}).click();
  await expect(page.getByRole("status")).toContainText("Sesi lain telah dikeluarkan");
  await page.getByRole("button",{name:"Keluar akun"}).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("link",{name:"Masuk",exact:true})).toBeVisible();
});

test("profil sosial tanpa email tetap terbaca tanpa form sandi lokal",async({page})=>{
  const account={user:"fixture",name:"Anggota Uji",role:"member"};
  await page.route("**/api/me",r=>r.fulfill({json:account}));
  await page.route("**/api/profile",r=>r.fulfill({json:{...account,method:"github",canChangePassword:false}}));
  await page.goto("/profile");
  await expect(page.getByText("Tidak dibagikan oleh penyedia")).toBeVisible();
  await expect(page.getByText("Kata sandi akun ini dikelola melalui GitHub.")).toBeVisible();
  await expect(page.locator('input[type="password"]')).toHaveCount(0);
});
