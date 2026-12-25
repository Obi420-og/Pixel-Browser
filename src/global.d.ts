import type { PixelAPI } from './types';

declare global {
  interface Window {
    pixel: PixelAPI;
  }
}

export {};
