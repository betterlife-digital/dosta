/* Dosta — text for the version number, the Download and Check for updates buttons, and the Updates page. */
(function (BR) {
  'use strict';

  Object.assign(BR.strings, {
    'nav.update': 'Updates',

    // Footer and side menu
    'release.version': 'Version {version}',
    'release.download': 'Download',
    'release.downloadNote': '{app} {version}, works offline',
    'release.check': 'Check for updates',
    'release.checkNote': 'You have version {version}',
    'release.downloading': 'Downloading {app} {version}. To take your plan with you, back it up now and restore it in the downloaded {app}.',
    'release.backUp': 'Back up now',

    // Updates page, opened from "Check for updates" in a downloaded copy
    'release.newerTitle': 'A newer {app} is ready',
    'release.newerLead': 'You have version {have}. The newest is {version}.',
    'release.downloadVersion': 'Download {app} {version}',
    'release.howTitle': 'How to update',
    'release.how1': 'In the {app} you have now, go to Settings and choose Back up now.',
    'release.how2': 'Unzip the new version. Copy its files over the old ones, keeping the folder in the same place.',
    'release.how3': 'Open index.html as usual. Your plan is still there.',
    'release.whatsNew': 'What\'s new in {version}',
    'release.sameTitle': 'You have the newest {app}',
    'release.sameLead': 'Version {version} is the newest. There\'s nothing to do.',
    'release.aheadLead': 'You have version {have}, which is newer than the {version} on this website.',

    // Updates page in the online version, without a version to compare
    'release.getTitle': 'Download {app}',
    'release.getLead': 'Keep {app} on your own computer. It works without the internet, and there\'s nothing to install.',
    'release.startTitle': 'How to start',
    'release.start1': 'Unzip the download somewhere you keep things, such as your Documents folder.',
    'release.start2': 'Open the folder and double-click index.html. It opens in your web browser.',
    'release.moveNote': 'Your plan on this website doesn\'t move by itself. Back it up in Settings here, then choose Restore from a backup in the downloaded {app}.',

    // Updates page in a downloaded copy
    'release.localTitle': 'Is there a newer {app}?',
    'release.localLead': 'You have version {version}. Checking opens {app}\'s website in your web browser. {app} itself never connects to the internet.',
    'release.checkButton': 'Check for a newer version'
  });
})(window.BR);
