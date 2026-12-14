/* Dosta ? your crypto wallet addresses, shown on crypto.html (Donate ? Give with Crypto).
   This is the only place to change them.

   For each coin:
     name     the coin's name, shown as the heading
     symbol   its short name, e.g. BTC
     network  the network people must send it on. Be exact: the same coin sent on another network is lost.
     address  your receiving address. Copy and paste it from your wallet app; never type it by hand.
     note     optional: anything else people need to know, e.g. a memo or tag that some coins need

   To remove a coin, delete its line. To add one, copy a line and change it.
   The "PASTE-YOUR-?" addresses are placeholders: build.py won't make a release while any are left. */
(function (BR) {
  'use strict';

  BR.wallets = [
    {
      name: 'Private Bitcoin', symbol: 'BTC', network: 'Bitcoin',
      address: 'sp1qq0r99u2ee6kk2mr6em7x7r3yus9c033w4w269kxngc4dkc09apgvvqsqhzthf99sqvevg6lucxz7ysn8z8qlxjc7zd8r263dmejppc9yh522yzut',
      note: 'A Silent Payments address (starts with sp1), so nobody else can see what you give. Your wallet needs to support Silent Payments, for example Cake Wallet, Sparrow, BlueWallet, Wasabi, Nunchuk or BitBox. If yours can?t pay it, use the Bitcoin address below.'
    },
    {
      name: 'Bitcoin', symbol: 'BTC', network: 'Bitcoin',
      address: 'bc1q7sjuc78k78n5n0y97ysyv3ltx89qvjy3pw76l4',
      note: 'Works from any Bitcoin wallet or exchange.'
    },
    { name: 'Monero', symbol: 'XMR', network: 'Monero', address: '46TQWyoYwvjXyNQvf33yhFijsMYM7i8FD7bGQyyBFnJEHxAwc1NDbuXWkfAZUUoS9tM5t2jQYuxb1PSvxyVRiVU7Qvq6ufu' },
    { name: 'Ethereum', symbol: 'ETH', network: 'Ethereum', address: '0xF393DD018599924DFd4fF37FA5E2902Ec35620EA' },
    { name: 'Solana', symbol: 'SOL', network: 'Solana', address: '4qPPHiJuHwtoFdmDLL4bqF7WHJkRevUWmYunaJWchzcM' }
  ];
})(window.BR);