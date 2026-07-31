import React from 'react';
import { renderHook, act } from '@testing-library/react-native';
import AppleIAPService from '../src/utils/AppleIAPService';
import { verifyAppleSubscription } from '../src/utils/api';
import { PaymentProvider, usePayment } from '../src/contexts/PaymentContext';

jest.mock('../src/utils/AppleIAPService', () => ({
  __esModule: true,
  default: {
    purchase: jest.fn(),
    finish: jest.fn(() => Promise.resolve(true)),
    restorePurchases: jest.fn(),
    initialize: jest.fn(() => Promise.resolve()),
  },
}));
jest.mock('../src/utils/api', () => ({
  verifyAppleSubscription: jest.fn(),
}));
jest.mock('../src/contexts/SubscriptionContext', () => ({
  useSubscription: () => ({ checkStatus: jest.fn(), isPremium: false }),
}));

const wrapper = ({ children }) => <PaymentProvider>{children}</PaymentProvider>;

describe('purchaseWithApple', () => {
  beforeEach(() => jest.clearAllMocks());

  it('purchases via AppleIAPService, verifies with the backend, and finishes the transaction', async () => {
    const purchase = {
      productId: 'com.mitoslearning.app.neet2027',
      transactionReceipt: 'base64-receipt',
    };
    AppleIAPService.purchase.mockResolvedValue(purchase);
    verifyAppleSubscription.mockResolvedValue({ premiumExpiry: '2027-06-01' });

    const { result } = renderHook(() => usePayment(), { wrapper });

    await act(async () => {
      await result.current.purchaseWithApple({ id: 'com.mitoslearning.app.neet2027' });
    });

    expect(AppleIAPService.purchase).toHaveBeenCalledWith('com.mitoslearning.app.neet2027');
    expect(verifyAppleSubscription).toHaveBeenCalledWith({
      receiptData: 'base64-receipt',
      productId: 'com.mitoslearning.app.neet2027',
    });
    expect(AppleIAPService.finish).toHaveBeenCalledWith(purchase);
  });
});
