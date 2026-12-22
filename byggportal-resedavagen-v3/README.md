# Byggportal v3.1 — Resedavägen 3 (Nacka Velamsund 1:96)

Multi-user projektstyrningsportal byggd med **Next.js 15 (App Router)**, **TypeScript**, **Tailwind CSS** och **Google Sheets + Google Drive som live-databas** — 100 % utan Supabase!

Utformad specifikt för att du ska kunna **gå på byggplatsen på Resedavägen 3, spela in ett röstmeddelande i Gemini-chatten i mobilen** och få Kanban, kalender, ritningsbank och ekonomi **uppdaterade direkt på sidan**.

---

## Arkitektur & Äkta Behörighetsstyrning (RBAC)

1. **Två fysiskt separerade Google Sheets i din Drive:**
   * **Byggportal Drift — Resedavägen 3** (`15fEqIatesGHdSt2Ns9CudxLTTsJur0KenfCaXDr5A34`): Flikarna `Tasks`, `Comments`, `Calendar`, `RoadClosures`, `Drawings`, `Photos` och `SiteInfo`.
   * **Byggportal Ekonomi (PRIVAT) — Resedavägen 3** (`1Y91SWyIcGA1AyG0EVPA6b-47CeBttxplkOXDbghtTSg`): Flikarna `Budget`, `ATA` och `Cashflow`.
   * **Google Drive-mapp för PDF-ritningar & Kontrollfoton** (`1kel8QhD1O4VESNQPrrOTcFR-ThC1wH-H`).
2. **Server-side rollskydd (`src/lib/auth.ts` & `src/app/api/portal/route.ts`):**
   * Användare loggar in med sin projektkod (**Byggherre**, **KA** eller **Entreprenör**) — inga krångliga konton för hantverkare!
   * Inloggningen sätter en kryptografiskt signerad **HMAC-SHA256 HTTP-Only-cookie** på servern.
   * **Ekonomi-arket läses och skrivs ENDAST på servern när rollen är `byggherre`** — varken KA eller entreprenörer kan någonsin se en enda siffra i nätverkstrafiken.
   * För rollen `entreprenor` filtrerar servern dessutom bort alla arkiverade ritningar så att endast **`GÄLLANDE BYGGHANDLING`** skickas till mobilen/datorn.
3. **Automatisk synk mot röst i Gemini-chatten:**
   * Portalen synkar automatiskt mot Google Sheets var 20:e sekund (plus manuell **Synka**-knapp). Så fort Gemini har uppdaterat arket efter ditt röstmeddelande syns det på sidan!

---

## Kom igång på 3 minuter (utan Google Cloud Console!)

### Steg 1: Aktivera Apps Script-bryggan i ditt Google Sheet (ca 1 minut)
1. Öppna **Byggportal Drift — Resedavägen 3** i Google Sheets.
2. Gå till **Tillägg (Extensions) → Apps Script** och klistra in koden från `google-apps-script/Code.gs`.
3. Klicka på **Projektinställningar (⚙️) → Skriptegenskaper (Script Properties)** och lägg till:
   * `APPS_SCRIPT_SECRET` = valfritt långt lösenord/hemlig nyckel.
4. Klicka på **Distribuera → Ny distribution → Typ: Webbapp**:
   * **Kör som:** *Jag (`oscar@tatarna.se`)*
   * **Vem har åtkomst:** *Alla* (anropen kräver din hemliga `APPS_SCRIPT_SECRET`)
5. Kopiera **Webbapp-URL:en**.

### Steg 2: Konfigurera `.env.local` (eller Vercel Environment Variables)
```bash
cp .env.example .env.local
```
Fyll i:
* `PORTAL_SESSION_SECRET` (valfri slumpad sträng på minst 32 tecken)
* `PORTAL_BYGGHERRE_CODE`, `PORTAL_KA_CODE`, `PORTAL_ENTREPRENOR_CODE` (era valda PIN-/åtkomstkoder)
* `APPS_SCRIPT_WEBHOOK_URL` och `APPS_SCRIPT_SECRET` (från Steg 1)
* *(Valfritt)* `GEMINI_API_KEY` om du även vill köra AI-panelen inne i själva webbportalen utöver Gemini-chatten.

### Steg 3: Kör lokalt eller deploya gratis på Vercel
```bash
npm install
npm run dev
```
Koppla sedan GitHub-repot `feolp/byggportal-resedavagen` i [Vercel](https://vercel.com) med samma miljövariabler så har du en skarp länk till både dator och hantverkarnas mobiler!
