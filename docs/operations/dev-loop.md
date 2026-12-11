# Utvecklingsloopen: vilket skript körs var

Den här sidan visar vilket skript som körs på vilken maskin, i vilken ordning,
och vad man gör när något stoppar. Bygget i sig beskrivs i [BUILD.md](BUILD.md).

Inga IP-adresser, värdnamn eller användarnamn står i repot. Platshållare:
`<user>@<veriton>` och `<veriton-ssh-alias>` är din SSH-väg till Veriton.

## Maskiner

| Maskin | Roll |
| --- | --- |
| dev-builder | Bygg-VM:en. Här finns repot och här byggs ISO:n. |
| Veriton | KVM-värden. Kör `anemone-test`. SPICE lyssnar bara på localhost. |
| Arbetsstationen | Där du tittar på testsessionen (FreeBSD, Bazzite eller Debian). |
| `anemone-test` | Test-VM:en på Veriton. Startar den publicerade ISO:n. |

## Skripten

| Skript | Körs på | Behöver | Gör |
| --- | --- | --- | --- |
| `scripts/build-anemone.sh` | dev-builder, från repots rot | Vanlig användare (aldrig med sudo); skriptet anropar sudo internt för live-build | Bygger ISO:n från grunden till `artifacts/` och pekar om `artifacts/anemone-os-latest.iso`. Skriver build-stampen. |
| `scripts/build-cleanup-anemone.sh` | dev-builder | Vanlig användare; sudo internt | Rensar live-builds byggtillstånd (`lb clean --purge`) och återställer filägare. |
| `scripts/dev-publish-latest-iso.sh` | dev-builder | `ANEMONE_VERITON_SSH=<user>@<veriton>`; sudo på Veriton (interaktivt) | Kopierar den senaste ISO:n till Veriton, pekar om `anemone-os-latest.iso` där och jämför SHA256 lokalt och på Veriton. |
| `scripts/dev-start-test-vm.sh` | Veriton | sudo (virsh) | Stänger av `anemone-test` om den kör, kallstartar den mot den publicerade ISO:n och visar `domblklist` och `domdisplay` (SPICE-porten). |
| `scripts/dev-view-test-vm.sh` | Arbetsstationen | bash, ssh, `remote-viewer` (eller Flatpak-varianten); `ANEMONE_VERITON_SSH=<veriton-ssh-alias>`; valfritt `ANEMONE_SPICE_PORT` (standard 5900), `ANEMONE_LOCAL_SPICE_PORT` (standard 15900) och `ANEMONE_SSH_TIMEOUT` (standard 30 sekunder); nyckelinloggning till Veriton (se nedan) | Kontrollerar först att Veriton nås och att `anemone-test` kör, öppnar sedan en SSH-tunnel till SPICE och startar viewern. Tunneln stängs när viewern stängs. |
| `scripts/validate-live-baseline.sh` | I den startade live-sessionen | – | Kontrollerar att baspaketen finns i den körande sessionen. |

## Hela loopen, i ordning

1. **Bygg** (dev-builder):
   `./scripts/build-anemone.sh`
   Notera build-stampen och ISO:ns SHA256. Återställ sedan stampfilen, så att
   den aldrig committas (TD-02):
   `git restore live-build/config/includes.binary/boot/grub/anemone-build-stamp.cfg`
2. **Publicera** (dev-builder):
   `ANEMONE_VERITON_SSH=<user>@<veriton> ./scripts/dev-publish-latest-iso.sh`
   Kontrollera att SHA256 är densamma lokalt och på Veriton.
3. **Kallstarta** (Veriton):
   `./scripts/dev-start-test-vm.sh`
   Kontrollera i `domblklist` att den nya ISO:n används, och notera SPICE-porten
   i `domdisplay`.
4. **Öppna Tailscale-kanalen** (arbetsstationen → Veriton):
   `<Lars fills in the exact step>`
5. **Titta** (arbetsstationen):
   `ANEMONE_VERITON_SSH=<veriton-ssh-alias> ./scripts/dev-view-test-vm.sh`
   Ange `ANEMONE_SPICE_PORT=<port>` om porten från steg 3 inte är 5900.
   Vägen genom Tailscale-kanalen kan ta över 15 sekunder. Skriptet väntar
   därför upp till 30 sekunder på SSH och på tunneln. Ange
   `ANEMONE_SSH_TIMEOUT=<sekunder>` om det behövs mer.
6. **Verifiera** (i live-sessionen): kontrollera att build-stampen i
   `/run/live/medium/boot/grub/anemone-build-stamp.cfg` stämmer med steg 1, och
   gå igenom acceptanskriterierna i briefen.

## Nyckelinloggning från en arbetsstation

`dev-view-test-vm.sh` loggar in på Veriton utan att fråga efter lösenord.
Varje arbetsstation behöver därför en SSH-nyckel som Veriton godkänner för
användaren i `<veriton-ssh-alias>`. Det görs en gång per arbetsstation.

1. Skapa en nyckel på arbetsstationen, om du inte redan har en:
   `ssh-keygen -t ed25519`
2. Kopiera den publika nyckeln till Veriton (här frågar SSH efter lösenordet
   en sista gång):
   `ssh-copy-id -i ~/.ssh/id_ed25519.pub <user>@<veriton>`
   Om `ssh-copy-id` saknas: lägg till innehållet i `~/.ssh/id_ed25519.pub` på en
   egen rad i `~/.ssh/authorized_keys` för `<user>` på Veriton.
3. Om nyckeln har en lösenfras, lägg in den i ssh-agent innan du kör skriptet:
   `ssh-add ~/.ssh/id_ed25519`
4. Kontrollera att det fungerar utan lösenordsfråga:
   `ssh -o BatchMode=yes <veriton-ssh-alias> true`
   Kommandot ska avslutas utan fel och utan att fråga något.

## När något inte fungerar

`dev-view-test-vm.sh` stannar med ett av följande meddelanden. Meddelandena står
här ordagrant, som skriptet skriver dem.

**`ERROR: Veriton was reached, but key login was refused.`**
Veriton svarar, men SSH-servern nekade inloggningen (`Permission denied`).
Arbetsstationen har ingen nyckel som Veriton godkänner för användaren, eller så
är nyckeln inte laddad.
Gör så här: sätt upp nyckelinloggning (avsnittet ovan) eller ladda nyckeln med
`ssh-add`, och kör skriptet igen.

**`ERROR: Cannot reach Veriton via '<alias>'.`**
SSH når inte Veriton inom `ANEMONE_SSH_TIMEOUT` sekunder (standard 30). Oftast
är Tailscale-kanalen inte öppen, eller så är arbetsstationen på fel nätverk.
Gör så här: öppna Tailscale-kanalen (steg 4) och kör skriptet igen. Om vägen är
långsam, höj `ANEMONE_SSH_TIMEOUT`.

**`ERROR: anemone-test does not seem to be running (no SPICE on port N).`**
Veriton svarar, men ingenting lyssnar på SPICE-porten.
Gör så här: starta VM:en på Veriton med `dev-start-test-vm.sh` (steg 3). Om
`domdisplay` visar en annan port än 5900, sätt `ANEMONE_SPICE_PORT` till den.

**`ERROR: Could not check for SPICE on Veriton ('ss' failed there).`**
Kontrollen kunde inte köras på Veriton.
Gör så här: logga in på Veriton och kontrollera att `ss` (paketet iproute2)
finns.

**`ERROR: SSH tunnel terminated unexpectedly.`**
Tunneln dog innan den kom igång. Troligast är att den lokala porten (standard
15900) redan används, eller att SSH-anslutningen nekades.
Gör så här: välj en annan lokal port med `ANEMONE_LOCAL_SPICE_PORT=<port>`, eller
kontrollera SSH-anslutningen till Veriton.

**`ERROR: The tunnel did not come up within N s.`**
Tunneln startade men svarade inte inom `ANEMONE_SSH_TIMEOUT` sekunder (standard
30). Troligast är att anslutningen till Veriton är långsam eller avbröts, eller
att `anemone-test` stannade efter kontrollen.
Gör så här: kontrollera Tailscale-kanalen och att `anemone-test` kör, och kör
skriptet igen. Om vägen är långsam, höj `ANEMONE_SSH_TIMEOUT`.

**`ERROR: Port '<värde>' is not a number.`**
`ANEMONE_SPICE_PORT` eller `ANEMONE_LOCAL_SPICE_PORT` innehåller något annat än
siffror.
Gör så här: rätta variabeln.

**`ERROR: ANEMONE_SSH_TIMEOUT '<värde>' is not a positive number of seconds.`**
`ANEMONE_SSH_TIMEOUT` är inte ett heltal större än noll.
Gör så här: rätta variabeln, till exempel `ANEMONE_SSH_TIMEOUT=30`.
