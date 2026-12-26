// The product tour and the printable guide are kept on Google Drive. Both files have to be shared
// with "Anyone with the link", or customers see Google's sign-in page instead of them.
const VIDEO_ID = '1oi4dXbKmwcM3fDnmlZbOXh9GNH3JZXVU';
const PDF_ID = '1wHpJe9rYAzTVBKk6f1qAMtuucPKf3GIE';

const driveFile = (id: string) => `https://drive.google.com/file/d/${id}`;

export const TOUR_VIDEO = {
  // Drive's own player, made to sit inside another page. The web server's security header has to
  // allow it by name (frame-src in deploy/nginx-site.conf).
  embedUrl: `${driveFile(VIDEO_ID)}/preview`,
  // The same video on its own page, for a browser or network that blocks the player.
  url: `${driveFile(VIDEO_ID)}/view`,
  minutes: 5,
  length: '4:38',
};

export const GUIDE_PDF_URL = `${driveFile(PDF_ID)}/view`;
