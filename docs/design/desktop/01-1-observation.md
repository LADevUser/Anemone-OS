# Spike 01.1 – Vanilla GNOME Observation

**Datum:** 2026-12-09
**Observatör:** Lars
**Resultat:** PASS. Baslinjen är känd och fungerar.

## Testmiljö

- **ISO:** befintlig senaste bygge, build-stamp `20260822-2229` (commit `a26cd5f`). Ingen ny ISO byggdes för denna observation.
- **VM:** `anemone-test` på Veriton (UEFI, 4 GiB, 2 vCPU).
- **Visning:** SPICE via SSH-tunnel över Tailscale från en FreeBSD-arbetsstation. Tunneln sattes upp manuellt; `dev-view-test-vm.sh` användes inte.

## Observerat

| Område | Observation |
| --- | --- |
| Boot | GRUB → Plymouth → GDM-autologin går igenom utan störningar. |
| GRUB-meny | Tillfälliga texter: "Utforska Anemone OS", "Stäng av", "Avancerat...". |
| Första vyn | Sessionen startar i GNOME Overview med apprutnätet, inte på ett skrivbord. Anemones bakgrundsbild syns. |
| Till skrivbordet | Det kräver GNOME-kunskap. Även en erfaren användare fick tänka efter för att hitta dit. |
| Basprogram | Alla program i basutbudet startar. |
| Identitet | "Anemone" visas i stället för "Debian" där användaren ser systemets namn. |

## Mot de tre orienteringsfrågorna

- **Var är jag?** Det är GNOME som svarar, inte Anemone: man möts av ett apprutnät, inte av en arbetsplats.
- **Vad gör jag här?** Inget i miljön svarar på den frågan.
- **Hur börjar jag?** Genom att välja ett program i rutnätet, vilket förutsätter att man redan vet vilket.

## Kandidater till 01.2 (inga beslut)

- **Overview vid start.** GNOME har troligen ingen dconf-nyckel som stänger av Overview vid inloggning, så åtgärden blir sannolikt steg 4 i beslutsordningen (en underhållen extension). Det ska verifieras, inte antas.

## Inte observerat eller testat i 01.1

- GNOME Search och dess sökleverantörer (VAR).
- Klockan och kalendern (NÄR).
- Nautilus-sökning och indexering.
- Internetåtkomst i VM:en. Libvirts NAT bör ge den automatiskt, men det är inte kontrollerat.
- Hela kedjan publicera → kallstarta → `dev-view-test-vm.sh` från FreeBSD. Detta är acceptanskriterium för det första desktop-snittet.

## Avsiktligt, inte fel

Bootbilden är en skiss som ännu inte är färdig, med konstnärens blyertsfrågor kvar i marginalen. Användaren har inte kommit fram till Anemone än. Detta är konstnärlig avsikt och ska inte åtgärdas (se CLAUDE.md, *Visual assets*).

## Backlogg (utanför desktop-spåret; bootkedjan är fryst)

- **Menytexterna.** De tre beslutade raderna ska tillbaka i GRUB-menyn. Det blir en egen uppgift.
- **GRUB-typografi.** Öppen designfråga, inget fel. GRUB ritar bitmappsfonter med ett fast antal pixlar, så samma `.pf2` ser olika ut beroende på upplösning (`gfxmode`). Typsnittet ska prövas på riktiga skärmar, från enkla bärbara datorer till 4K.
- **TD-02.** Varje bygge skriver om en git-spårad fil, build-stampen.

## Nästa steg

**Spike 01.2 – Gap analysis.** Inför den behövs en ögonblicksbild av den startade sessionens tillstånd: Shell-inställningar, aktiva extensions, sökleverantörer, favoritappar och Nautilus-indexering. Först bestäms vad som ska samlas in, sedan hur. Kandidaten för insamlingen är qemu-guest-agent, som körs från Veriton och inte kräver nätverk eller nycklar i avbildningen, men det kräver ett beslut eftersom ett paket måste läggas till i ISO:n.
