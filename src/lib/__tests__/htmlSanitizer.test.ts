import { describe, expect, it } from 'vitest';
import { sanitizeKatexHtml } from '../htmlSanitizer';

describe('htmlSanitizer', () => {
  it('strips script tags and inline event handlers while keeping safe text', () => {
    const dirty = '<p onclick="alert(1)">مرحبا</p><script>window.x=1</script>';
    const clean = sanitizeKatexHtml(dirty);
    expect(String(clean)).toContain('مرحبا');
    expect(String(clean).toLowerCase()).not.toContain('<script');
    expect(String(clean).toLowerCase()).not.toContain('onclick');
  });
});