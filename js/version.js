// Versionsnummer som visas längst ned på sidan. Höj den när något uppdateras:
//   x.y.Z  liten rättning (till exempel en bugg eller en text)
//   x.Y.0  ny funktion eller nytt spel
//   X.0.0  stor ändring
export const VERSION = "1.2.1";
window.FS_VERSION = VERSION;
var el = document.getElementById("app-version");
if (el) el.textContent = "V " + VERSION;
