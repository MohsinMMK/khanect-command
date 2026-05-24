import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll } from 'vitest';

let restoreAnchorClick: (() => void) | null = null;

beforeAll(() => {
  const originalClick = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function clickPatched(this: HTMLAnchorElement) {
    if (this.hasAttribute('download')) return;
    return originalClick.call(this);
  };
  restoreAnchorClick = () => {
    HTMLAnchorElement.prototype.click = originalClick;
  };
});

afterAll(() => {
  restoreAnchorClick?.();
});

afterEach(() => {
  cleanup();
});
