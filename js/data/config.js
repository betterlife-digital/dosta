/* Dosta - app details in one place. Change these when the name, website and links are final.

   Leave a url empty ('') to hide that link. Changing the name never touches saved plans or backups.
   
   The example.com addresses are placeholders, so nobody lands on a stranger's page by accident. */

(function (BR) {
  'use strict';

  BR.config = {
    appName: 'Dosta',
    tagline: 'Private money planner',
    author: 'Ian Grom',
    copyrightYear: '2026',
    license: 'AGPL-3.0-only',   // see LICENSE; businesses can also buy a commercial licence (README)

    website: 'https://dosta.org/',
    repo: 'https://github.com/betterlife-digital/dosta',
    issues: 'https://github.com/betterlife-digital/dosta/issues',

    devTools: false,   // shows the test language in Settings → Language; set to false for release

    // Donate buttons, shown in this order. These example.com addresses are placeholders: paste your
    // real page in place of each. An empty url ('') hides that button.
    donate: [
      { id: 'coffee', name: 'Buy Me a Coffee', url: 'https://buymeacoffee.com/betterlife.digital' },       // https://buymeacoffee.com/yourname
      // { id: 'kofi', name: 'Ko-fi', url: 'https://ko-fi.com/betterlife.digital' },                       // https://ko-fi.com/yourname
      // { id: 'github', name: 'GitHub Sponsors', url: 'https://github.com/sponsors/betterlife.digital' }, // https://github.com/sponsors/yourname
      // { id: 'liberapay', name: 'Liberapay', url: 'https://liberapay.com/betterlife.digital' },          // https://liberapay.com/yourname
	  { id: 'crypto', name: 'Crypto', url: 'https://www.dosta.nz/app/crypto.html' } ,                        // https://www.dosta.nz/app/crypto.html
      { id: 'paypal', name: 'PayPal', url: 'https://www.paypal.com/ncp/payment/J9AZYF796XG96' }            // https://paypal.me/yourname
    ]
  };
})(window.BR);