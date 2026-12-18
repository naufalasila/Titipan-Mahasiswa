import { test, expect, type APIRequestContext, type Page } from "@playwright/test";

test("admin membuat akun, mengubah sandi anggota lokal saja, dan menghapus akun", async ({page, browser, baseURL}) => {
  const email = `kelola-${Date.now()}@example.invalid`, password = "kata sandi akun uji";
  await page.setViewportSize({width:375,height:760});
  await page.goto("/admin/user");
  await page.getByLabel("Email",{exact:true}).fill(process.env.TITIPAN_TEST_ADMIN!);
  await page.getByLabel("Kata sandi").fill(process.env.TITIPAN_TEST_PASSWORD!);
  await page.getByRole("button",{name:"Masuk",exact:true}).click();
  await expect(page).toHaveURL(/\/admin\/user$/);
  for (const name of ["Admin Uji","Anggota fixture google","Anggota fixture facebook","Anggota fixture github"]) {
    const protectedRow = page.getByRole("listitem").filter({has:page.getByText(name,{exact:true})}).first();
    await expect(protectedRow).toBeVisible();
    await expect(protectedRow.getByRole("button",{name:/Ubah kata sandi/})).toHaveCount(0);
  }
  await page.getByLabel("Nama tampilan").fill("Anggota Kelola");
  await page.getByLabel("Email",{exact:true}).fill(email);
  await page.getByLabel("Kata sandi",{exact:true}).fill(password);
  await page.getByRole("button",{name:"Tambah akun",exact:true}).click();
  const row = page.getByRole("listitem").filter({hasText:email});
  await expect(row).toContainText("Belum pernah masuk");
  await expect(page.getByLabel("Kata sandi",{exact:true})).toHaveValue("");
  const member = await browser.newContext({baseURL});
  try {
    const login = await member.request.post("/api/login",{headers:{"X-Titipan-Request":"1"},data:{email,password}});
    expect(login.status()).toBe(204);
    await page.reload();
    await expect(row).toContainText("Login terakhir");
    const edit = row.getByRole("button",{name:"Ubah kata sandi Anggota Kelola"});
    await edit.click();
    const newPassword="kata sandi anggota pengganti";
    await row.getByLabel("Kata sandi baru",{exact:true}).fill(newPassword);
    await row.getByLabel("Konfirmasi kata sandi baru").fill("konfirmasi tidak cocok");
    await row.getByRole("button",{name:"Simpan kata sandi"}).click();
    await expect(row.getByRole("alert")).toContainText("Konfirmasi tidak sama");
    expect((await member.request.get("/api/jobs")).status()).toBe(200);
    await row.getByLabel("Konfirmasi kata sandi baru").fill(newPassword);
    await row.getByRole("button",{name:"Simpan kata sandi"}).click();
    await expect(row.getByRole("status")).toContainText("Kata sandi diubah");
    await expect(row.locator('input[type="password"]')).toHaveCount(0);
    expect((await member.request.get("/api/jobs")).status()).toBe(401);
    expect((await member.request.post("/api/login",{headers:{"X-Titipan-Request":"1"},data:{email,password:newPassword}})).status()).toBe(204);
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

test("pelaksana menyelesaikan titipan langsung dari kartu Aktivitas", async ({browser, baseURL}, info) => {
  const owner = await browser.newContext({baseURL});
  const runner = await browser.newContext({baseURL,viewport:{width:375,height:812},permissions:["camera","geolocation"],geolocation:{latitude:0.1234,longitude:0.5678}});
  const post = async (client: APIRequestContext, path: string, data: object, status: number) => {
    const res = await client.post(`/api${path}`,{data,headers:{"X-Titipan-Request":"1"}});
    expect(res.status()).toBe(status);
    return res;
  };
  const summary = "Ambil buku di koperasi";
  try {
    for (const [name,ctx] of [["Penitip",owner],["Pelaksana",runner]] as const) {
      await post(ctx.request,"/register",{name,email:`${name}-${Date.now()}@example.invalid`,password:"kata sandi akun uji"},204);
    }
    const {id} = await (await post(owner.request,"/jobs",{kind:"umum",summary,area:"Koperasi kampus",tip:1000,deadline:new Date(Date.now()+3600000).toISOString()},201)).json();
    const {roomId} = await (await post(runner.request,`/jobs/${id}/claim`,{},201)).json();
    const room = `/rooms/${roomId}`;
    const a=await owner.newPage(), b=await runner.newPage();
    await Promise.all([a.goto("/aktivitas"),b.goto("/aktivitas")]);
    const card=b.getByRole("article").filter({hasText:summary}), ownerCard=a.getByRole("article").filter({hasText:summary});
    const chat=card.getByRole("link",{name:"Buka percakapan"}), finish=card.getByRole("button",{name:"Selesaikan",exact:true});
    await expect(ownerCard.getByRole("link",{name:"Buka percakapan"})).toBeVisible();
    await expect(ownerCard.getByRole("button",{name:"Selesaikan"})).toHaveCount(0);
    await expect(finish).toBeDisabled();
    await expect(finish).toHaveAccessibleDescription(/Sepakati rincian dan tip/);
    const linkBox = (await chat.boundingBox())!, finishBox = (await finish.boundingBox())!;
    expect(finishBox.y).toBeGreaterThanOrEqual(linkBox.y+linkBox.height);
    expect(finishBox.width).toBe(linkBox.width);
    async function captureCard(name: string) {
      await card.evaluate(el=>el.scrollIntoView({block:"center",behavior:"instant"}));
      const box = (await card.boundingBox())!, nav = (await b.getByRole("navigation",{name:"Navigasi utama"}).boundingBox())!;
      expect(box.y + box.height).toBeLessThanOrEqual(nav.y);
      await card.screenshot({path:info.outputPath(name)});
    }
    await captureCard("kartu-negosiasi.png");
    await chat.click();
    await expect(b).toHaveURL(new RegExp(`/ruang/${roomId}$`));
    await b.getByRole("link",{name:"Kembali ke aktivitas"}).click();
    await post(runner.request,room+"/propose",{revision:0,tip:1000,details:"Serahkan buku di koperasi."},204);
    await post(owner.request,room+"/agree",{revision:1},204);
    await expect(finish).toBeEnabled();
    await expect(ownerCard).toContainText("Dikerjakan");
    await expect(ownerCard.getByRole("button",{name:"Selesaikan"})).toHaveCount(0);
    await captureCard("kartu-dikerjakan.png");
    await finish.click();
    const camera=b.getByRole("dialog",{name:"Foto penyelesaian"});
    await camera.getByRole("button",{name:"Batal"}).click();
    expect((await (await owner.request.get(`/api${room}`)).json()).state).toBe("dikerjakan");
    await finish.click();
    await expect(b).toHaveURL(/\/aktivitas$/);
    await camera.getByRole("button",{name:"Buka kamera"}).click();
    await camera.getByRole("button",{name:"Ambil foto dengan lokasi"}).click();
    await camera.getByRole("button",{name:"Kirim bukti & selesaikan"}).click();
    await expect(b.getByRole("button",{name:"Riwayat",pressed:true})).toBeVisible();
    for (const p of [a,b]) {
      const entry=p.getByRole("region",{name:"Riwayat selesai"}).getByRole("article").filter({hasText:summary});
      await expect(entry.getByRole("link",{name:"Lihat foto penyelesaian"})).toBeVisible();
      await expect(entry.getByRole("button",{name:"Selesaikan"})).toHaveCount(0);
    }
  } finally {await Promise.all([runner.close(),owner.close()]);}
});

test("dua akun menyepakati titip cetak dan melihat foto penyelesaian yang sama", async ({ browser, baseURL }, info) => {
  const summary = `Cetak materi praktikum ${Date.now()}`;
  const phone = await browser.newContext({ baseURL, viewport: { width: 375, height: 760 } });
  const laptop = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, permissions:["camera","geolocation"], geolocation:{latitude:-6.1234,longitude:106.4321} });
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
    const complete=bima.getByRole("button",{name:"Selesaikan",exact:true});
    await expect(complete).toBeDisabled();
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
    await expect(ayu.getByText("Chat privat · Dikerjakan",{exact:true})).toBeVisible();
    await expect(ayu.getByRole("button",{name:"Selesaikan",exact:true})).toHaveCount(0);
    await complete.click();
    await bima.getByRole("button",{name:"Batal",exact:true}).click();
    await complete.click();
    await bima.getByRole("button",{name:"Buka kamera"}).click();
    await bima.evaluate(()=>{
      const get = navigator.geolocation.getCurrentPosition.bind(navigator.geolocation);
      navigator.geolocation.getCurrentPosition = (_ok, fail) => {
        navigator.geolocation.getCurrentPosition = get;
        fail?.({code:1,message:"Izin fixture ditolak",PERMISSION_DENIED:1,POSITION_UNAVAILABLE:2,TIMEOUT:3});
      };
    });
    const shutter=bima.getByRole("button",{name:"Ambil foto dengan lokasi"});
    await shutter.click();
    const cameraAlert=bima.getByRole("dialog",{name:"Foto penyelesaian"}).getByRole("alert");
    await expect(cameraAlert).toContainText("Lokasi belum tersedia");
    await shutter.click();
    await bima.getByRole("button",{name:"Ambil ulang"}).click();
    await shutter.click();
    await expect(bima.getByText("Lokasi: -6.1234, 106.4321")).toBeVisible();
    await bima.screenshot({path:info.outputPath("pratinjau-fixture.png")});
    const submit=bima.getByRole("button",{name:"Kirim bukti & selesaikan"});
    await bima.route("**/api/rooms/*/complete",r=>r.abort(),{times:1});
    await submit.click();
    await expect(cameraAlert).toContainText("Coba kirim ulang");
    await expect(ayu.getByText("Chat privat · Dikerjakan")).toBeVisible();
    await submit.click();
    await expect(bima.getByText("Titipan selesai · Percakapan hanya baca")).toBeVisible();
    for (const p of [ayu,bima]) {
      await p.reload();
      const img = p.getByAltText("Foto penyelesaian bertanda waktu dan lokasi");
      await expect(img).toBeVisible();
      await img.evaluate(el=>(el as HTMLImageElement).decode());
      if (p === bima) await p.screenshot({path:info.outputPath("chat-selesai-fixture.png")});
      await p.getByRole("link",{name:"Kembali ke aktivitas"}).click();
      await expect(p).toHaveURL(/\/aktivitas$/);
      await p.reload();
      const entry=p.getByRole("region",{name:"Riwayat selesai"}).getByRole("article").filter({hasText:summary});
      await expect(entry).toContainText(p===ayu?"KAMU MENITIPKAN":"KAMU MENYELESAIKAN");
      const photo=await entry.getByRole("link",{name:"Lihat foto penyelesaian"}).getAttribute("href");
      const res=await p.request.get(photo!);
      expect(res.status()).toBe(200);
      expect(res.headers()["content-type"]).toBe("image/jpeg");
    }
    await ayu.screenshot({path:info.outputPath("riwayat-fixture.png")});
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
    await page.getByRole("link",{name:/Buka profil/}).click();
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
