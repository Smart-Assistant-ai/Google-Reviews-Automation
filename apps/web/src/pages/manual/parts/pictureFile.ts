export interface PictureFile {
  src: string;
  width: number;
  height: number;
  // Says what the picture shows, for anyone who can't see it.
  alt: string;
}

// The screenshots are taken at one and a half times their size on screen, so they stay sharp.
const SHARPNESS = 1.5;

// How wide the pictured part of the app is on a real screen.
export const lifeSize = (picture: PictureFile) => Math.round(picture.width / SHARPNESS);
