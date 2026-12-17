import { test, expect, type Page } from "@playwright/test";

test("admin membuat dan menghapus akun anggota dari daftar pengguna", async ({page, browser, baseURL}) => {
  const email = `kelola-${Date.now()}@example.invalid`, password = "kata sandi akun uji";
  await page.setViewportSize({width:375,height:760});
  await page.goto("/admin/user");
  await page.getByLabel("Email",{exact:true}).fill(process.env.TITIPAN_TEST_ADMIN!);
  await page.getByLabel("Kata sandi").fill(process.env.TITIPAN_TEST_PASSWORD!);
  await page.getByRole("button",{name:"Masuk",exact:true}).click();
  await expect(page).toHaveURL(/\/admin\/user$/);
  await page.getByLabel("Nama tampilan").fill("Anggota Kelola");
  await page.getByLabel("Email",{exact:true}).fill(email);
  await page.getByLabel("Kata sandi").fill(password);
  await page.getByRole("button",{name:"Tambah akun",exact:true}).click();
  const row = page.getByRole("listitem").filter({hasText:email});
  await expect(row).toContainText("Belum pernah masuk");
  await expect(page.getByLabel("Kata sandi")).toHaveValue("");
  const member = await browser.newContext({baseURL});
  try {
    const login = await member.request.post("/api/login",{headers:{"X-Titipan-Request":"1"},data:{email,password}});
    expect(login.status()).toBe(204);
    await page.reload();
    await expect(row).toContainText("Login terakhir");
    const remove = row.getByRole("button",{name:"Hapus akun Anggota Kelola"});
    page.once("dialog", dialog => dialog.dismiss());
    await remove.click();
    await expect(row).toBeVisible();
    page.once("dialog", async dialog => {
      expect(dialog.message()).toContain(email);
      await dialog.accept();
    });
    await remove.click();
    await expect(page.getByRole("status")).toContainText("Akun Anggota Kelola dihapus");
    await expect(row).toHaveCount(0);
    expect((await member.request.get("/api/jobs")).status()).toBe(401);
  } finally { await member.close(); }
});

test("dua akun menyepakati titip cetak dan mengonfirmasi serah terima", async ({ browser, baseURL }) => {
  const summary = `Cetak materi praktikum ${Date.now()}`;
  const phone = await browser.newContext({ baseURL, viewport: { width: 375, height: 760 } });
  const laptop = await browser.newContext({ baseURL, viewport: { width: 1280, height: 800 } });
  const ayu = await phone.newPage(), bima = await laptop.newPage();
  async function login(page: Page, user: string) {
    await page.goto("/daftar");
    await page.getByLabel("Nama tampilan").fill(user==="ayu"?"Ayu":"Bima");
    await page.getByLabel("Email",{exact:true}).fill(`${user}-${Date.now()}@example.invalid`);
    await page.getByLabel("Kata sandi").fill("kata sandi pengujian");
    await page.getByRole("button", { name: "Buat akun" }).click();
    await expect(page.getByRole("heading", { name: "Papan titipan" })).toBeVisible();
  }
  try {
    await Promise.all([login(ayu, "ayu"), login(bima, "bima")]);
    expect(await bima.locator(".shell").evaluate(el=>el.clientWidth)).toBeLessThanOrEqual(480);
    await ayu.getByRole("link", { name: "Pasang", exact: true }).click();
    await ayu.getByLabel("Ringkasan").fill(summary);
    await ayu.getByLabel("Area atau lokasi").fill("Koperasi kampus");
    const tomorrow = new Date(Date.now()+86400000);
    await ayu.locator('[name=deadline]').fill(tomorrow.toISOString().slice(0,10)+"T18:00");
    const tip = ayu.getByLabel("Tawaran tip awal");
    await expect(tip).toHaveValue("");
    await tip.fill("1700");
    await ayu.getByRole("button", { name: "Pasang ke papan" }).click();
    await expect(ayu.getByRole("heading", {name:"Aktivitasku"})).toBeVisible();
    await bima.locator("article").filter({hasText:summary}).getByRole("button", {name:"Klaim & mulai chat"}).click();
    await expect(bima.getByRole("heading",{name:"Ayu", exact:true})).toBeVisible();
    await ayu.locator("article").filter({hasText:summary}).getByRole("link",{name:"Buka percakapan"}).click();
    await ayu.getByRole("textbox",{name:"Pesan",exact:true}).fill("Aku bayar langsung ke toko.");
    await ayu.getByRole("button",{name:"Kirim pesan"}).click();
    await expect(bima.getByText("Aku bayar langsung ke toko.")).toBeVisible();
    const png = await ayu.evaluate(()=>document.createElement("canvas").toDataURL("image/png").split(",")[1]);
    await ayu.getByLabel("Foto bukti cetak").setInputFiles({ name:"bukti.png",mimeType:"image/png",buffer:Buffer.from(png,"base64") });
    await expect(bima.getByText("Bukti dikirim", {exact:true})).toBeVisible();
    expect(await bima.getByAltText("Foto bukti yang dikirim penitip").evaluate(el=>(el as HTMLImageElement).decode().then(()=> (el as HTMLImageElement).naturalWidth))).toBeGreaterThan(0);
    await bima.reload();
    await expect(bima.getByText("Aku bayar langsung ke toko.")).toBeVisible();
    await bima.getByText("Rincian & kesepakatan",{exact:true}).click();
    await bima.getByRole("button",{name:"Ajukan rincian & tip"}).click();
    await bima.getByLabel("Rincian usulan").fill("Ambil dua lembar di koperasi.");
    await bima.getByLabel("Tip usulan").fill("2100");
    await bima.getByRole("button",{name:"Kirim & setujui usulan"}).click();
    await ayu.getByText("Rincian & kesepakatan",{exact:true}).click();
    await ayu.getByRole("button",{name:"Setujui usulan 1"}).click();
    await expect(ayu.getByText("Dikerjakan",{exact:true})).toBeVisible();
    await bima.getByRole("button",{name:"Ajukan serah terima"}).click();
    await ayu.getByRole("button",{name:"Saya sudah menerima titipan"}).click();
    await expect(bima.getByText("Titipan selesai · Percakapan hanya baca")).toBeVisible();
    expect(await ayu.evaluate(()=>document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  } finally { await Promise.all([phone.close(),laptop.close()]); }
});

test("tamu, anggota, dan admin melihat data sesuai hak; alasan tidak ikut klaim berikutnya",async({page,browser,baseURL},info)=>{
  const calls:string[]=[];
  page.on("request",r=>{if(r.url().includes("/api/"))calls.push(new URL(r.url()).pathname);});
  await page.goto("/");
  await expect(page.getByRole("heading",{name:"Papan titipan"})).toBeVisible();
  await expect(page.getByRole("link",{name:"Buat akun",exact:true})).toBeVisible();
  await expect(page.locator("article,.count-chip")).toHaveCount(0);
  await page.goto("/aktivitas");
  await expect(page.getByRole("heading",{name:"Masuk untuk melanjutkan"})).toBeVisible();
  expect(calls.every(path=>path==="/api/me")).toBe(true);
  const adminPaths=["/admin","/admin/user","/admin/titipan/aktif","/admin/titipan/selesai","/admin/klaim/batal"];
  for (const path of adminPaths) {
    const res=await page.request.get(path,{maxRedirects:0});
    expect(res.status()).toBe(307);
    const dest=new URL(res.headers().location,baseURL);
    expect(dest.pathname).toBe("/masuk");
    if(path!=="/admin")expect(dest.searchParams.get("next")).toBe(path);
  }
  await page.goto("/masuk");
  for (const provider of ["Google","Facebook","GitHub"]) {
    await page.getByRole("link",{name:`Lanjutkan dengan ${provider}`,exact:true}).click();
    await expect(page.getByRole("alert")).toContainText(`Login ${provider} belum diaktifkan`);
  }
  const email=`anggota-${Date.now()}@example.invalid`,password="kata sandi pengujian";
  await page.goto("/daftar");
  await page.getByLabel("Nama tampilan").fill("Pelaksana Uji");
  await page.getByLabel("Email",{exact:true}).fill(email);
  await page.getByLabel("Kata sandi").fill(password);
  await page.getByRole("button",{name:"Buat akun"}).click();
  await expect(page.getByRole("heading",{name:"Papan titipan"})).toBeVisible();
  for (const path of adminPaths) {
    const res=await page.request.get(path,{maxRedirects:0});
    expect(res.status()).toBe(307);
    expect(new URL(res.headers().location,baseURL).pathname).toBe("/");
  }
  const owner=await browser.newContext({baseURL});
  try{
    const header={"X-Titipan-Request":"1"};
    expect((await owner.request.post("/api/register",{headers:header,data:{name:"Penitip Uji",email:`penitip-${Date.now()}@example.invalid`,password}})).status()).toBe(204);
    const summary=`Titipan untuk batal ${Date.now()}`;
    const res=await owner.request.post("/api/jobs",{headers:header,data:{kind:"umum",summary,area:"Kampus",deadline:new Date(Date.now()+3600000),tip:500}});
    expect(res.status()).toBe(201);
    const {id}=await res.json();
    await page.locator("article").filter({hasText:summary}).getByRole("button",{name:"Klaim & mulai chat"}).click();
    await page.getByText("Rincian & kesepakatan",{exact:true}).click();
    await page.getByRole("button",{name:"Lepas klaim",exact:true}).click();
    const confirm=page.getByRole("button",{name:"Ya, lepas klaim"});
    await expect(confirm).toBeDisabled();
    const why=`Bentrok jadwal ${id}`;
    await page.getByLabel("Alasan pembatalan").fill(why);
    await confirm.click();
    await expect(page).toHaveURL(/\/aktivitas$/);
    const secondClaim=await page.request.post(`/api/jobs/${id}/claim`,{headers:header});
    expect(secondClaim.status()).toBe(201);
    const secondRoom=(await secondClaim.json()).roomId;
    expect((await page.request.post(`/api/rooms/${secondRoom}/release`,{headers:header,data:{reason:"Jadwal pengambilan berubah."}})).status()).toBe(204);
    await page.getByRole("button",{name:"Keluar akun"}).click();
    await expect(page.getByRole("link",{name:"Masuk",exact:true})).toBeVisible();
    const loginAdmin=async()=>{
      await page.getByLabel("Email",{exact:true}).fill(process.env.TITIPAN_TEST_ADMIN!);
      await page.getByLabel("Kata sandi").fill(process.env.TITIPAN_TEST_PASSWORD!);
      await page.getByRole("button",{name:"Masuk",exact:true}).click();
    };
    await page.goto("/masuk?next=https%3A%2F%2Fexample.invalid%2F");
    await loginAdmin();
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByRole("heading",{name:"Dashboard admin"})).toBeVisible();
    const homeResponse=await page.request.get("/",{maxRedirects:0});
    expect(homeResponse.status()).toBe(307);
    expect(new URL(homeResponse.headers().location,baseURL).pathname).toBe("/admin");
    await page.goto("/");
    await expect(page).toHaveURL(/\/admin$/);
    const nav=page.getByRole("navigation",{name:"Navigasi admin"});
    await expect(nav.getByRole("link")).toHaveCount(5);
    await expect(page.getByRole("navigation",{name:"Navigasi utama"})).toHaveCount(0);
    await expect(page.getByRole("link",{name:"Pasang",exact:true})).toHaveCount(0);
    const report=await (await page.request.get("/api/admin/dashboard")).json();
    for (const [href,count] of [[adminPaths[1],report.users.length],[adminPaths[2],report.active],[adminPaths[3],report.finished],[adminPaths[4],report.cancellations.length]] as const) {
      await expect(page.locator(`.admin-metric[href="${href}"] strong`)).toHaveText(String(count));
    }
    await page.screenshot({path:info.outputPath("dashboard-admin-desktop.png")});
    await page.setViewportSize({width:390,height:844});
    await page.screenshot({path:info.outputPath("dashboard-admin-mobile.png"),fullPage:true});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(390);
    await nav.getByRole("link",{name:"Pengguna",exact:true}).click();
    await page.reload();
    await expect(page.getByText(email,{exact:true})).toBeVisible();
    await nav.getByRole("link",{name:"Titipan aktif",exact:true}).click();
    await expect(page.getByRole("heading",{name:summary,exact:true})).toHaveCount(1);
    await expect(page.locator(".admin-list li")).toHaveCount(report.active);
    await nav.getByRole("link",{name:"Titipan selesai",exact:true}).click();
    await expect(page.getByRole("heading",{name:/Daftar titipan/})).toBeVisible();
    await expect(page.locator(".admin-list li")).toHaveCount(report.finished);
    await nav.getByRole("link",{name:"Pembatalan klaim",exact:true}).click();
    await expect(page.getByText(why,{exact:true})).toBeVisible();
    await expect(page.getByRole("heading",{name:summary,exact:true})).toHaveCount(2);
    await page.screenshot({path:info.outputPath("pembatalan-klaim-mobile.png"),fullPage:true});
    await page.getByRole("button",{name:"Keluar akun"}).click();
    await expect(page.getByRole("link",{name:"Masuk",exact:true})).toBeVisible();
    await page.goto("/admin/klaim/batal");
    await expect(page).toHaveURL(/\/masuk\?next=/);
    await expect(page.getByText(why)).toHaveCount(0);
    await loginAdmin();
    await expect(page).toHaveURL(/\/admin\/klaim\/batal$/);
    await page.reload();
    await expect(page.getByText(why,{exact:true})).toBeVisible();
  }finally{await owner.close();}
});
