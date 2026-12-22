# Masterplan & Kravspecifikation: Byggportal — Resedavägen 3 (Velamsund 1:96)

## 1. Projektbakgrund & Fältarbetsflöde
**Byggportal** är ett skräddarsytt projektstyrningssystem för rivning av befintligt fritidshus (1954) och nybyggnation på **Resedavägen 3, 132 50 Saltsjö-Boo (Nacka Velamsund 1:96)**.

### Kärnflöde ute på byggplatsen (Röst → Gemini → Google Sheets → Webbportal)
1. Byggherren går på tomten på Resedavägen 3 och spelar in ett röstmeddelande direkt i **Gemini-chatten** i mobilen (t.ex. avklarade moment, nya uppgifter till elektriker/mark, leveranstider eller ÄTA-noteringar).
2. Gemini skriver strukturerat direkt till projektets två **Google Sheets** och organiserar ritningar/foton i **Google Drive**.
3. **Byggportalen (Next.js)** läser och skriver mot samma Google Sheets via en server-side brygga med strikt rollseparering (**Byggherre**, **KA**, **Entreprenör**).

---

## 2. Verifierad Fastighets- & Byggplatsdata (Nacka Velamsund 1:96)
* **Detaljplan (DP 638) & Byggrätt:**
  * **Tomtyta:** 2 536 m²
  * **Friliggande huvudbyggnad:** Max **140 m² BYA** vid **8,0 m** nockhöjd, alternativt max **180 m² BYA** vid **6,5 m** nockhöjd.
  * **Komplementbyggnader:** Totalt max **70 m²** (största enskilda max **40 m²**, nockhöjd max **4,5 m**).
  * **Lägsta grundläggningsnivå mot översvämning:** **+2,7 m (RH2000)**.
* **Kommunalt VA & Väg (Område C – Sommarbo):**
  * **Nacka Vatten och Avfall** (PL Emma Nilsson, BL Jimmy With) + **Frentab Entreprenad** (PC Daniel Englund, AL Erik Lundell, `omradec@frentab.se`, jour `070-329 60 59`).
  * **Tidplan & avstängningar:** Preliminärt **november 2027** på Resedavägen. Avstängt sammanhängande **mån 06:30 – fre 13:00** (öppet helger); ca **3 m in på tomten** nyttjas tillfälligt.
* **Kritiska tekniska regler:**
  * **Enskilt vatten:** Befintlig borrad brunn är **otjänlig** enligt SGS rapport `26412450` / `26412556` (2026-09-16).
  * **Fiber:** Aktiv fiber ska märkas upp och sparas vid rivning (~25 000 kr besparing).
  * **El (Boo Energi):** **16 A fasfördelning + Wi-Fi/nätverk till fasadmätarskåp** för Tibber Pulse / lastbalansering.
  * **Vägsamfällighet (STvF, Velamsund GA:2):** Årsutdebitering 13 500 kr/år (2026–2027) + slitageavgift 8 000 kr vid nybyggnation.

---

## 3. Behörighetsmatris (Server-Side RBAC & Fysiskt Separerade Google Sheets)

| Modul / Google Sheet | Byggherre (`byggherre`) | Kontrollansvarig (`ka`) | Entreprenör (`entreprenor`) |
| :--- | :--- | :--- | :--- |
| **Kanban (`Drift -> Tasks & Comments`)** | Full åtkomst | Full åtkomst | Läsa, flytta status, kommentera |
| **Kalender (`Drift -> Calendar & RoadClosures`)** | Full åtkomst | Läsa / Skriva händelser | Läsa + se krockvarningar |
| **Ritningsbank (`Drift -> Drawings` + Drive)** | Alla revisioner + uppladdning | Alla revisioner + uppladdning | Endast **`GÄLLANDE BYGGHANDLING`** |
| **Kontrollfoton (`Drift -> Photos` + Drive)** | Läsa / Ladda upp | Läsa / Ladda upp | Läsa / Ladda upp egenkontroll |
| **Ekonomi & ÄTA (`Ekonomi PRIVAT -> Budget, ATA, Cashflow`)** | **Full åtkomst** | **BLOCKERAD PÅ SERVERN** | **BLOCKERAD PÅ SERVERN** |
