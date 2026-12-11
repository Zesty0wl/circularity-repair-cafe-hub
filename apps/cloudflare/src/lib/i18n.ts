// The Worker shows French in link-sharing pictures and in the starter data it
// writes for a French hub, so it always loads the French dictionary. Import
// this file for its effect (`import '../lib/i18n.js'`) in any module that
// calls translate(). The website loads the dictionary only when it needs it.
import { registerDictionary } from '@circularity/shared';
import { fr } from '@circularity/shared/i18n/fr';

registerDictionary('fr', fr);
