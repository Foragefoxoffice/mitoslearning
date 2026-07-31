import { Platform } from 'react-native';
import { shouldUseAppleIAP } from '../src/utils/purchaseRouting';

describe('shouldUseAppleIAP', () => {
  afterEach(() => {
    Platform.OS = 'ios';
  });

  it('is true on iOS for the main plan (not combined with test series)', () => {
    Platform.OS = 'ios';
    expect(shouldUseAppleIAP(false)).toBe(true);
  });

  it('is false on iOS when the purchase includes a test series bundle', () => {
    Platform.OS = 'ios';
    expect(shouldUseAppleIAP(true)).toBe(false);
  });

  it('is false on android regardless of bundle selection', () => {
    Platform.OS = 'android';
    expect(shouldUseAppleIAP(false)).toBe(false);
    expect(shouldUseAppleIAP(true)).toBe(false);
  });
});
