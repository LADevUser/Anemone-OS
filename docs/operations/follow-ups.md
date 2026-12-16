# Uppföljningar: kontrollerade och avgjorda

Saker som upptäckts som bieffekter eller öppna frågor, hur de kontrollerades
och vad Lars beslutade. Varje post anger vilken build den kontrollerades mot.

## xz-utils

**Status:** xz-utils absent by side effect of loop 02, checked, accepted.

**Vad hände:** loop 02 tog bort `unattended-upgrades`. `xz-utils` hade bara
installerats som beroende till det, och försvann därför ur imagen. Kommandona
`xz`, `unxz` och `xzcat` finns inte längre. Biblioteket `liblzma5` finns kvar.

**Kontrollerat** (statiskt, i chrooten från build `20261215-1502 / a3f02fb`):

1. **Initramfs och kärnuppdateringar.** Imagen använder `initramfs-tools`,
   inte dracut. Bara hjälpprogrammet `dracut-install` finns, utan
   dracut-konfiguration. `/etc/initramfs-tools/initramfs.conf` har
   `COMPRESS=zstd`, men `zstd` finns inte heller, så `mkinitramfs` faller
   tillbaka till gzip (`W: No zstd in ..., using gzip`, rad 186–188). xz
   används bara om `COMPRESS=xz`. Kärnmodulerna är `.ko.xz`. De läggs in i
   initramfs som de är, och kärnan packar upp dem själv
   (`CONFIG_MODULE_DECOMPRESS=y`). `kmod` läser dem genom `liblzma.so.5`.
   **En kärnuppdatering på en installerad dator behöver alltså inte
   `xz`-programmet.**
2. **Andra anrop.** Skript, hooks och systemd-enheter anropar inte `xz`,
   `unxz` eller `xzcat` som något som måste finnas:
   - `update-pciids` och `lesspipe` kontrollerar först om programmet finns.
   - `savelog -J` använder xz, men inget i imagen anropar `savelog`.
   - I live-hooken är `unlzma` en kärnmodul, inte ett program.
   - AppArmor-profilerna för evince och man ger bara rättigheter.
3. **Packa upp i Filer.** Nautilus använder `gnome-autoar`, som bygger på
   `libarchive`. `libarchive` länkar `liblzma.so.5` direkt och anropar inget
   externt program. `file-roller` finns inte i imagen.

**Det som saknas:** att packa upp en `.xz`-fil för hand i terminalen. Lägg
till `xz-utils` med en brief om det behovet uppstår.
