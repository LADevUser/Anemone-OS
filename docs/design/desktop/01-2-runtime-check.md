# Spike 01.2 – Verifiering i körande session

**Datum:** 2026-12-10
**Testare:** Lars
**ISO:** `anemone-os-v1.0.0-20261209-1501.iso`, build-stamp `20261209-1501 / 74438c9` (med rättelsen av regionnyckeln, loop 01)
**Miljö:** `anemone-test` på Veriton, visad via SPICE från FreeBSD-arbetsstationen

Den här verifieringen kompletterar den statiska analysen i `01-2-gap-analysis.md`.

## Checklistan

| # | Punkt | Resultat | Iakttagelse |
| --- | --- | --- | --- |
| 1 | Startar i Overview, ingen välkomstdialog | **Bekräftat** | Sessionen öppnar i Overview med dash och sökfält. Ingen GNOME Tour. |
| 2 | Favoriter i dash | **Bekräftat** | Firefox, Filer, Programvara, Textredigerare, Miniräknare, Hjälp. Evolution saknas, och det finns ingen trasig ikon i dess ställe. |
| 3 | Hett hörn | **Bekräftat** | Overview öppnas sällan av misstag men går att öppna så. Ingen åtgärd krävs nu. |
| 4 | Shell-sökning hittar fil | **PASS** | `tstDoc.txt` i Dokument hittas via Super → sök. Filer visas först. |
| 5 | localsearch igång | **PASS** | `localsearch-3` körs. Sökning i filinnehåll testades inte. |
| 6 | Svenska mappnamn | **PASS** | Bilder, Dokument, Hämtningar, Mallar, Musik, Publikt, Skrivbord, Video. |
| 7 | Klockans popup | **PASS** | Kalender, veckodag i rubriken och notislista visas. En heldagshändelse med påminnelse gick att lägga in och visas i kalendern. Tid och datum stämmer med referensmaskiner. Veckonummer saknas, i enlighet med analysen. |
| 8 | Kontakt i Shell-sökningen | **PASS** | En kontakt ("Birgitta Testdotter") som skapades i Kontakter hittas via Super → "birgi". |
| 9 | Utkast i Textredigeraren | **Ej avgjort** | När Textredigeraren startades igen öppnades `tstDoc.txt` direkt, så sessionen återställs. Utkastet förkastades aktivt i stängningsdialogen, så det testades inte om osparade utkast sparas. |
| 10 | Region | **PASS** | `gsettings get org.gnome.system.locale region` ger `'sv_SE.UTF-8'`. Inställningar → Region och språk visar Svenska / Sverige. Bekräftar att loop 01 fungerar. |

## Nya iakttagelser

1. **Sökningen ger brus vid korta söksträngar.** Sökningen "tst" gav, utöver rätt fil, en världsklocka (en stad i USA) och fyra träffar från Programvara (bland annat programmen scilab och scinotes samt verktyg för USB-minnen). För Birgitta är sådana träffar förvirrande. Det stärker förslaget om **KONFIGURERA** av sökleverantörer och sökordning.
2. **Uppdateringsnotiser i live-sessionen.** Programvara visade "Uppdateringar är redo att installeras" efter ungefär 20 minuter. I en live-session, och i demon, är det störande och missvisande. Ny kandidat för **KONFIGURERA** (inställningar för automatiska uppdateringar i gnome-software), att bedöma i 01.3.
3. **Internet fungerar automatiskt** i `anemone-test`. Att uppdateringar hämtades visar att libvirts NAT ger nätverk utan konfiguration.

## Loop 01 – kedjans resultat

| Steg | Resultat |
| --- | --- |
| 1–3 Bygge (Code) | PASS (se PR #15) |
| 4 Publicering till Veriton | PASS. SHA256 stämmer lokalt och på Veriton. |
| 5 Kallstart av `anemone-test` | PASS. Rätt ISO bakom `anemone-os-latest.iso`, SPICE på standardporten. |
| 6 Visning från FreeBSD | PASS med förutsättning. SPICE-kanalen måste först vidarebefordras via Tailscale, ett steg som inte är dokumenterat i repot. |
| 7 Verifiering i sessionen | PASS. Build-stampen stämmer, regionen är rättad, inget annat förändrat. |

## Uppföljning

- Dokumentera vilket skript som körs på vilken maskin, samt det nödvändiga Tailscale-steget, i `docs/operations/`.
- `dev-view-test-vm.sh` väntar en fast sekund innan viewern startar. Låt skriptet i stället vänta tills porten svarar (egen chore-PR).
- tmux på dev-builder, så att byggen överlever ett avbrott i nätverket.
- live-build saknar zstd och faller tillbaka på gzip. Låg prioritet.
