/* Dosta — interface text for the password lock (M5 part 2). */
(function (BR) {
  'use strict';

  Object.assign(BR.strings, {
    'settings.snapshotItem': '{date} \u00b7 bills: {bills} \u00b7 goals: {goals}',

    'lock.settingsTitle': 'Password lock',
    'lock.offText': 'Lock your plan with a password, so nobody else using this computer can open it. Your plan and its safety copies are then stored encrypted in this browser.',
    'lock.turnOn': 'Protect with a password',
    'lock.onText': 'Your plan is protected. It\'s stored encrypted, and you\'ll need your password each time you open Dosta.',
    'lock.autoLabel': 'Lock after 15 minutes without use',
    'lock.lockNow': 'Lock now',
    'lock.turnOff': 'Turn off the lock',
    'lock.backupNote': 'Plain backups aren\'t covered by this lock. Use Back up with a password for copies that leave this computer.',
    'lock.noCrypto': 'This browser can\'t lock your plan here.',

    'lock.enableTitle': 'Protect your plan with a password',
    'lock.warning': 'If you forget this password, your plan can\'t be opened, by you or anyone else. Make a backup first and keep it somewhere safe.',
    'lock.passwordLabel': 'Password',
    'lock.confirmLabel': 'Type it again',
    'lock.hint': 'At least 8 characters. A short sentence is easy to remember and hard to guess.',
    'lock.enableConfirm': 'Protect my plan',
    'lock.failed': 'The lock couldn\'t be turned on. Nothing was changed.',
    'lock.turnedOn': 'Your plan is now protected',

    'lock.disableTitle': 'Turn off the lock',
    'lock.disableText': 'Your plan will be stored without encryption again. Enter your password to confirm.',
    'lock.disableConfirm': 'Turn off the lock',
    'lock.turnedOff': 'The lock is off',

    'lock.pageTitle': 'Locked',
    'lock.title': 'Your plan is locked',
    'lock.lead': 'Enter your password to open Dosta.',
    'lock.unlock': 'Unlock',
    'lock.unlocking': 'Unlocking\u2026',
    'lock.empty': 'Enter your password.',
    'lock.wrong': 'That password doesn\'t open your plan.',
    'lock.damaged': 'Your locked plan seems damaged and can\'t be opened.',
    'lock.forgotTitle': 'Forgot your password?',
    'lock.forgotText': 'Without the password, the locked plan can\'t be opened. You can delete it and start fresh, then restore a backup file in Settings if you have one.',
    'lock.forgetButton': 'Delete the locked plan and start fresh',
    'lock.forgetTitle': 'Delete the locked plan?',
    'lock.forgetText': 'This permanently deletes the locked plan and its safety copies from this browser. It can\'t be undone.',
    'lock.forgotten': 'The locked plan was deleted.'
  });
})(window.BR);