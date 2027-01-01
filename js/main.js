// Startpunkt. Ordningen spelar roll: delad kod först, sedan onlinemotorn, och routern sist så att alla vyer
// hunnit registrera sig innan första adressen läses.
import './settings.js';
import './version.js';
import './kontakt.js';
import './core/kickoff.js';
import './core/sfx.js';
import './core/fs.js';
import './games/tre-klubbar.js';
import './games/karriarvagen.js';
import './core/auth.js';
import './core/records.js';
import './core/h2h.js';
import './core/privacy.js';
import './online/boot.js';
import './online/testhooks.js';   // window.__sc m.fl. (bara när mock eller testHook är påslagen i config)
import './core/router.js';
