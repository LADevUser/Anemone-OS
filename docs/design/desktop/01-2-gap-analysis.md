# Spike 01.2 – Gap-analys (statisk inventering)

**Datum:** 2026-12-09
**Brief:** `01-2-brief.md`. Bakgrund: `00-handoff-2026-09-06.md`, `01-1-observation.md`.
**Status:** Förslag. Alla klassningar är förslag; Lars beslutar.

## Underlag och metod

- **Källa:** `live-build/chroot/` från senaste bygget. `binary/boot/grub/anemone-build-stamp.cfg` anger `20260822-2229 / a26cd5f`. Chrootens dpkg-databas är identisk med byggmanifestet `live-build/live-image-amd64.packages` (1283 paket, samma versioner).
- **Grind (steg 1):** `git diff a26cd5f HEAD -- live-build/` är tom. Imagekonfigurationen har inte ändrats sedan bygget, så chrooten motsvarar det som `feature/desktop-v1` skulle bygga i dag. Anemones dconf-filer i chrooten är identiska med repots (`includes.chroot_after_packages/etc/dconf/`).
- **Läsning:** endast filer i chrooten (scheman, overrides, keyfiles, desktop-filer, sökleverantörer, dpkg-status) samt `apt-cache search/show` på byggvärden (Debian 13, paketlistor från 2026-11-21 och senare). Inget kördes i chrooten; inget skrevs.
- **Effektivt värde** = schemats standardvärde → leverantörs-override (`/usr/share/glib-2.0/schemas/*.gschema.override`, i filnamnsordning) → Anemone-keyfile (`/etc/dconf/db/local.d/`). Profilen `/etc/dconf/profile/user` är `user-db:user` + `system-db:local`; inga `locks/` finns, så allt kan ändras av användaren.
- **Versioner:** gnome-shell 48.7, mutter 48, nautilus 48.3, gnome-session 48.0.
- **Säkerhet:** *statiskt verifierad* = framgår av filerna. *Kräver körande session* = beteende som bara kan bekräftas i `anemone-test`.

Förkortningar för källor: `S:` schema-standard, `O:` override (fil), `K:` Anemone-keyfile, `P:` paket.

## Svar: Overview vid start

**Det finns ingen nyckel.** Varken `org.gnome.shell` eller `org.gnome.mutter` (eller något annat installerat schema) har en inställning som styr om sessionen startar i Overview. GNOME Shell 48 öppnar Overview vid inloggning av egen logik i sin JavaScript-kod. Det finns inga sessionslägen som filer (`/usr/share/gnome-shell/modes/` saknas) och inga installerade extensions (`/usr/share/gnome-shell/extensions/` saknas).

Alternativ, i beslutsordning:

1. **KONFIGURERA:** inte möjligt, ingen nyckel finns (statiskt verifierat).
2. **EXTENSION i Debian:** Debian 13 har inget paket vars enda syfte är detta. `gnome-shell-extension-dashtodock` (100-2, kräver gnome-shell ≥ 45, < 49) har enligt uppströms dokumentation en inställning för att inte visa Overview vid start. Att just Debian-paketet har den nyckeln är *inte verifierat*: det kräver att paketet laddas ned och granskas, vilket briefen inte tillåter. Nackdel: man tar in en hel docka för att få en boolesk inställning. Det är en stor visuell och beteendemässig förändring, och den ligger nära "likna macOS", som Anemone inte ska definieras av. `gnome-shell-extension-dash-to-panel` (68-2) har samma nackdel, fast åt Windows-hållet.
3. **EXTENSION utanför Debian:** små extensions på extensions.gnome.org gör exakt detta (några rader kod). De är inte paketerade i Debian, så underhållsansvaret hamnar hos Anemone.
4. **EGEN KOMPONENT:** en egen minimal extension (inte en Shell-patch). Den kräver underhåll för varje GNOME-version.
5. **AVSTÅ:** behåll Overview vid start och låt orienteringen ske på annat sätt (till exempel välkomstmapp eller favoriter).
6. **Arkitekturbeslut:** patcha Shell eller skriva ett eget sessionsläge. Föreslås inte.

**Förslag:** EXTENSION, men valet mellan alternativ 2, 3 och 4 är ett beslut för Lars. Före 01.3 bör man verifiera (a) att dash-to-dock-paketet har nyckeln och (b) om dockan i så fall kan begränsas så att den inte ändrar utseendet.

## Första vy och förflyttning

| Behov | Vad GNOME erbjuder i dag | Källa (fil / nyckel / paket) | Förslag till klassning | Säkerhet |
| --- | --- | --- | --- | --- |
| Start på en arbetsyta i stället för apprutnätet | Ingen inställning; Shell öppnar Overview vid inloggning | Inga nycklar i `org.gnome.shell`/`org.gnome.mutter`; `/usr/share/gnome-shell/extensions/` saknas | **EXTENSION** (se avsnittet ovan) | statiskt verifierad (ingen nyckel); att Overview visas: 01.1 |
| Välkomstdialog ("Welcome to GNOME") | Visas inte: Tour-appen saknas. Nyckeln är tom | `S: org.gnome.shell welcome-dialog-last-shown-version = ''`; `org.gnome.Tour.desktop` saknas (P: gnome-tour ej installerat) | **AVSTÅ** – en GNOME-tur är inte Anemones orientering | statiskt verifierad (Tour saknas); att dialogen uteblir: kräver körande session |
| Hot corner (övre vänstra hörnet öppnar Overview) | På | `S: org.gnome.desktop.interface enable-hot-corners = true` | **BEHÅLL** tills vidare; kan ge oavsiktlig Overview för ovana användare, pröva i session | statiskt verifierad (värde); effekt: kräver körande session |
| Super-tangenten | Öppnar Overview | `S: org.gnome.mutter overlay-key = 'Super'` | **BEHÅLL** (muskelminne) | statiskt verifierad |
| Arbetsytor | Dynamiska, endast på primär skärm | `O: 00_org.gnome.shell.gschema.override` → `org.gnome.mutter dynamic-workspaces = true`, `workspaces-only-on-primary = true` (gäller `:GNOME`); `num-workspaces = 4` ignoreras när dynamiskt | **BEHÅLL** | statiskt verifierad |
| Favoriter i dash | Firefox ESR, Evolution, Filer, Programvara, Textredigerare, Miniräknare, Hjälp. **Evolution är inte installerat** | `O: 10_gnome-shell.gschema.override` (P: gnome-shell) → `org.gnome.shell favorite-apps`; `org.gnome.Evolution.desktop` saknas | **KONFIGURERA** – Anemone-keyfile med en medvetet vald lista; Programvara (gnome-software) bör prövas mot arbetsplatsbilden | statiskt verifierad; att Evolution-ikonen inte visas: kräver körande session |
| Apprutnät | Standardordningen nämner fem appar som inte är installerade (Geary, Musik, Boxes, Console, Tour); 38 desktop-filer i `/usr/share/applications/` saknar `NoDisplay=true` | `S: org.gnome.shell app-picker-layout`; `S: org.gnome.desktop.app-folders folder-children = []` | **BEHÅLL** i 01.3; ordning och mappar beror på val i "första vy" | statiskt verifierad (värden); faktisk ordning och mappar "Verktyg"/"System": kräver körande session |
| Upptäckbarhet av kortkommandon | Ingen hjälp i Shell utöver Hjälp-appen | P: yelp, gnome-user-docs installerade; P: `gnome-shell-extension-shortcuts` 1.7.0-1 finns i Debian (Super+S visar kortkommandon) | **AVSTÅ** tills vidare; kandidat om VAR-testet visar att Super → skriv inte upptäcks | statiskt verifierad |

## VAR – var hittar jag det jag söker?

| Behov | Vad GNOME erbjuder i dag | Källa (fil / nyckel / paket) | Förslag till klassning | Säkerhet |
| --- | --- | --- | --- | --- |
| En sökruta för allt | Shell-sökning i Overview: skriv direkt efter Super | `S: org.gnome.mutter overlay-key = 'Super'`; Shell 48 | **BEHÅLL** – motorn finns; problemet är upptäckbarhet (se första vy) | statiskt verifierad (finns); upptäckbarhet: kräver körande session |
| Sökleverantörer | Tio installerade: Inställningar, Kontakter, Filer, Kalender, Klockor, Miniräknare, Tecken, Programvara, Terminal, Väder (Väder är avstängd som standard) | `/usr/share/gnome-shell/search-providers/*.ini` från P: gnome-control-center, gnome-contacts, nautilus-data, gnome-calendar, gnome-clocks, gnome-calculator, gnome-characters, gnome-software, gnome-terminal, gnome-weather (`DefaultDisabled=true`) | **KONFIGURERA** – välj vilka som hör till arbetsplatsen; Terminal, Tecken och Programvara är kandidater att stänga av | statiskt verifierad |
| Sökordning | Inställningar, Kontakter, Filer först, sedan övriga | `S: org.gnome.desktop.search-providers sort-order = ['org.gnome.Settings.desktop', 'org.gnome.Contacts.desktop', 'org.gnome.Nautilus.desktop']`; `disabled = []`, `enabled = []`, `disable-external = false` | **KONFIGURERA** – för en arbetsplats bör Filer och Kontakter troligen komma före Inställningar | statiskt verifierad |
| Hitta filer efter innehåll | localsearch (Tracker 3) är installerat och startar automatiskt; fulltext på | P: `tracker-extract` 3.8.2 (källa tracker-miners, `Provides: localsearch`), `tinysparql` 3.8.2; `/etc/xdg/autostart/localsearch-3.desktop`, `/usr/lib/systemd/user/localsearch-3.service`; `S: org.gnome.nautilus.preferences fts-enabled = true` | **BEHÅLL** | statiskt verifierad (installerat); att indexering faktiskt körs i livesessionen: kräver körande session |
| Vilka mappar indexeras | Skrivbord, Dokument, Musik, Bilder, Video rekursivt; hemmappen och Hämtningar bara på översta nivån; flyttbara medier inte | `S: org.freedesktop.Tracker3.Miner.Files index-recursive-directories = ['&DESKTOP', '&DOCUMENTS', '&MUSIC', '&PICTURES', '&VIDEOS']`, `index-single-directories = ['$HOME', '&DOWNLOAD']`, `index-removable-devices = false`, `initial-sleep = 15` | **KONFIGURERA** om en välkomstmapp läggs utanför dessa (till exempel direkt i `$HOME`, där bara översta nivån indexeras) | statiskt verifierad |
| Sökning i Filer | Rekursiv sökning endast lokalt; filter på senast ändrad | `S: org.gnome.nautilus.preferences recursive-search = 'local-only'`, `search-filter-time-type = 'last_modified'` | **BEHÅLL** | statiskt verifierad |
| Hitta en person | Kontakter-leverantören finns i Shell-sökningen | se VEM | se VEM | – |

## NÄR – när händer saker?

| Behov | Vad GNOME erbjuder i dag | Källa (fil / nyckel / paket) | Förslag till klassning | Säkerhet |
| --- | --- | --- | --- | --- |
| Klockan i toppraden | 24-timmarsklocka med datum; utan veckodag och sekunder | `K: 02-regional-defaults` → `clock-format = '24h'`; `S: org.gnome.desktop.interface clock-show-date = true`, `clock-show-weekday = false`, `clock-show-seconds = false` | **KONFIGURERA** – veckodag (`clock-show-weekday`) är en kandidat för en arbetsplats | statiskt verifierad |
| Veckonummer i kalendern | Av | `S: org.gnome.desktop.calendar show-weekdate = false` | **KONFIGURERA** – veckonummer används mycket i svenska arbetsplatser | statiskt verifierad |
| Kalender i klockans popup | Shells kalenderserver och evolution-data-server är installerade; GNOME Kalender finns | P: gnome-shell (`/usr/libexec/gnome-shell-calendar-server`), evolution-data-server 3.56.2 (`evolution-calendar-factory`), gnome-calendar 48.1 | **BEHÅLL** – händelser visas i popupen när en kalender har innehåll; fiktiva demohändelser är en senare fråga | statiskt verifierad (komponenterna); att händelser visas: kräver körande session |
| Notiser | Notisbanners på, även på låsskärmen; notislistan ligger i klockans popup | `S: org.gnome.desktop.notifications show-banners = true`, `show-in-lock-screen = true`; `S: org.gnome.shell.keybindings toggle-message-tray = ['<Super>v', '<Super>m']` | **BEHÅLL** | statiskt verifierad (värden); att notiser visas i popupen: kräver körande session |
| Världsklockor och väder i popupen | Inga platser angivna; automatisk plats av | `S: org.gnome.shell.world-clocks locations = []`, `S: org.gnome.shell.weather automatic-location = false`; P: gnome-clocks, gnome-weather | **AVSTÅ** – inte del av NÄR för arbetsplatsen | statiskt verifierad |
| Påminnelser | Evolutions larmtjänst finns | `/usr/share/applications/org.gnome.Evolution-alarm-notify.desktop` (P: evolution-data-server) | **BEHÅLL** | statiskt verifierad (finns); funktion: kräver körande session |

## VEM – vilka människor hör till arbetet?

| Behov | Vad GNOME erbjuder i dag | Källa (fil / nyckel / paket) | Förslag till klassning | Säkerhet |
| --- | --- | --- | --- | --- |
| Kontaktapp | GNOME Kontakter är installerat | P: gnome-contacts 48.0, med adressbok via evolution-data-server (`evolution-addressbook-factory`) och folks (P: libfolks26, libfolks-eds26) | **BEHÅLL** | statiskt verifierad |
| Personer i Shell-sökningen | Kontakter är sökleverantör och står tvåa i sorteringsordningen | `/usr/share/gnome-shell/search-providers/org.gnome.Contacts.search-provider.ini`; `S: sort-order` | **BEHÅLL** | statiskt verifierad (finns); träffar kräver kontakter: kräver körande session |
| Personer att hitta | Adressboken är tom i en livesession | `/etc/skel/` innehåller ingen adressbok (ingen `.local/share/evolution/`); inga kontaktdata i `includes.chroot_after_packages/` | **EGEN KOMPONENT** (innehåll, inte kod): fiktiva Björkvik-kontakter som demodata; formen är ett eget beslut | statiskt verifierad (inga data); beslut: Lars |
| Konton (organisationens katalog) | GNOME Online Accounts är installerat | P: gnome-online-accounts 3.54.5 | **AVSTÅ** i demo – kräver riktig tjänst | statiskt verifierad |

## VAD – vad arbetar jag med?

| Behov | Vad GNOME erbjuder i dag | Källa (fil / nyckel / paket) | Förslag till klassning | Säkerhet |
| --- | --- | --- | --- | --- |
| Senaste filer | Sparas, utan tidsgräns; "Senaste" i Filer | `S: org.gnome.desktop.privacy remember-recent-files = true`, `recent-files-max-age = -1`, `remember-app-usage = true` | **BEHÅLL** | statiskt verifierad (värden); att "Senaste" visas: kräver körande session |
| Standardmappar | xdg-user-dirs skapar Skrivbord, Hämtningar, Mallar, Publikt, Dokument, Musik, Bilder, Video; namnen översätts efter språket | `/etc/xdg/user-dirs.defaults`, `/etc/xdg/user-dirs.conf` (`enabled=True`); P: xdg-user-dirs 0.18, xdg-user-dirs-gtk; `/etc/default/locale` `LANG=sv_SE.UTF-8`; bootparameter `locales=sv_SE.UTF-8,en_US.UTF-8` | **BEHÅLL** (mappar är mappar) | statiskt verifierad (konfiguration); svenska mappnamn: kräver körande session |
| Filhanteraren | Filer (Nautilus) 48.3; ikonvy, dubbelklick, stjärnmärkning via localsearch | `S: org.gnome.nautilus.preferences default-folder-viewer = 'icon-view'`, `click-policy = 'double'`; P: nautilus (beror på `localsearch`) | **BEHÅLL** | statiskt verifierad |
| Välkomstmapp / "Börja här" | Finns inte | `/etc/skel/` innehåller bara `.bashrc`, `.bash_logout`, `.profile`, `.face`, `.face.icon`; `/usr/share/anemone/` bara `logos/anemone.svg` | **EGEN KOMPONENT** (innehåll): mappen ur handoff § 2; mappar och filer, ingen app | statiskt verifierad (saknas) |
| Ikoner på skrivbordet | Inga; GNOME visar inte skrivbordsmappen | P: `gnome-shell-extension-desktop-icons-ng` 48.1.0 finns i Debian, ej installerat | **AVSTÅ** – mappen nås via Filer; skrivbordsikoner är en estetisk förändring | statiskt verifierad |

## SNABBFÅNGST – hur fångar jag något innan jag tappar det?

| Behov | Vad GNOME erbjuder i dag | Källa (fil / nyckel / paket) | Förslag till klassning | Säkerhet |
| --- | --- | --- | --- | --- |
| Snabb anteckning | Textredigeraren finns i favoriterna; ingen anteckningsapp är installerad | P: gnome-text-editor 48.3; `org.gnome.TextEditor.desktop` i `favorite-apps` | **BEHÅLL** tills vidare – Textredigeraren sparar osparade utkast mellan sessioner | statiskt verifierad (installerad); att utkast sparas: kräver körande session |
| Anteckningsapp | Ingen installerad | Debian 13: P: `iotas` 0.11.0 (GNOME Circle), `bijiben` 40.1 (Anteckningar, gammal), `endeavour` 43.0 (att göra) | **AVSTÅ** i 01.3; om Textredigeraren inte räcker är `iotas` första kandidat (steg 4) – kräver beslut om att lägga till paket | statiskt verifierad |
| Fånga det som syns på skärmen | Shells skärmbildsverktyg | `S: org.gnome.shell.keybindings show-screenshot-ui = ['Print']`, `screenshot = ['<Shift>Print']` | **BEHÅLL** | statiskt verifierad |
| Urklippshistorik | Ingen | Debian 13: P: `gnome-shell-extension-gpaste` 45.3 | **AVSTÅ** | statiskt verifierad |
| Fånga med kamera | Kamera-appen finns | P: gnome-snapshot 48.0.1 | **BEHÅLL** (ingen åtgärd) | statiskt verifierad |
| Behålla det fångade | Livesessionen sparar ingenting mellan omstarter | `LB_BOOTAPPEND_LIVE` utan `persistence` | **AVSTÅ** i demon – utfall av live-läget ("utan att lämna några spår") | statiskt verifierad |

## Gränser: inget kräver en Shell-patch

Inget behov ovan har något förslag som kräver patchning av GNOME Shell. Det enda behov där konfigurationen inte räcker är Overview vid start, och där finns vägar via extensions (steg 4–5). Patcha Shell eller ett eget sessionsläge står kvar som **arkitekturbeslut** och föreslås inte.

## Iakttaget utanför briefen (ingen åtgärd)

- **`02-regional-defaults` sätter en nyckel som inte finns.** Keyfilen skriver `[org/gnome/system/locale] region='sv_SE.UTF-8'`, men schemat `org.gnome.system.locale` har sökvägen `/system/locale/`, och inget schema har sökvägen `/org/gnome/system/locale/`. Värdet läses därför aldrig. Det effektiva värdet är `region = ''` (standard), så regionformaten kommer från `LANG=sv_SE.UTF-8`. Föreslås som en separat uppgift.
- **Favoriterna pekar på Evolution, som inte är installerat** (se första vy).

## Att verifiera i körande session

1. [ ] Startar sessionen i Overview, och visas ingen välkomstdialog (GNOME Tour)?
2. [ ] Vilka favoriter syns i dashen? (Evolution förväntas saknas.)
3. [ ] Utlöses Overview lätt av misstag via det heta hörnet när man rör musen?
4. [ ] Super → skriv ett filnamn i Dokument: hittar Shell-sökningen filen, och i vilken ordning visas leverantörerna?
5. [ ] Är localsearch igång (`localsearch-3` i processlistan), och söker Filer i filinnehåll?
6. [ ] Har standardmapparna svenska namn (Skrivbord, Dokument, Hämtningar …)?
7. [ ] Klockans popup: visas kalender, eventuella händelser och notiser (till exempel efter att en notis skickats)?
8. [ ] Ger en kontakt som skapas i Kontakter en träff i Shell-sökningen?
9. [ ] Sparar Textredigeraren ett osparat utkast när fönstret stängs och öppnas igen (inom samma session)?
10. [ ] Vilket regionformat visas i Inställningar → System → Region och språk (bekräftar iakttagelsen om `02-regional-defaults`)?
