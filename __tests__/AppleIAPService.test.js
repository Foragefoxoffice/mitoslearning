jest.mock('react-native-iap', () => ({
  initConnection: jest.fn(() => Promise.resolve(true)),
  endConnection: jest.fn(() => Promise.resolve(true)),
  getProducts: jest.fn(() => Promise.resolve([])),
  requestPurchase: jest.fn(() => Promise.resolve()),
  finishTransaction: jest.fn(() => Promise.resolve(true)),
  getAvailablePurchases: jest.fn(() => Promise.resolve([])),
  purchaseUpdatedListener: jest.fn(),
  purchaseErrorListener: jest.fn(),
}));

const RNIap = require('react-native-iap');
const AppleIAPService = require('../src/utils/AppleIAPService').default;

describe('AppleIAPService.purchase', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('resolves with the purchase object when purchaseUpdatedListener fires for the same productId', async () => {
    let updateCallback;
    RNIap.purchaseUpdatedListener.mockImplementation((cb) => {
      updateCallback = cb;
      return { remove: jest.fn() };
    });
    RNIap.purchaseErrorListener.mockImplementation(() => ({ remove: jest.fn() }));

    await AppleIAPService.initialize();

    const purchasePromise = AppleIAPService.purchase('com.mitoslearning.app.neet2027');

    // Simulate the native module firing the purchase-updated event
    updateCallback({
      productId: 'com.mitoslearning.app.neet2027',
      transactionId: 'txn_123',
      transactionReceipt: 'base64-receipt',
    });

    const result = await purchasePromise;
    expect(result.transactionId).toBe('txn_123');
    expect(RNIap.requestPurchase).toHaveBeenCalledWith({ sku: 'com.mitoslearning.app.neet2027' });
  });

  it('rejects when purchaseErrorListener fires', async () => {
    let errorCallback;
    RNIap.purchaseUpdatedListener.mockImplementation(() => ({ remove: jest.fn() }));
    RNIap.purchaseErrorListener.mockImplementation((cb) => {
      errorCallback = cb;
      return { remove: jest.fn() };
    });

    await AppleIAPService.initialize();

    const purchasePromise = AppleIAPService.purchase('com.mitoslearning.app.neet2027');
    errorCallback({ code: 'E_USER_CANCELLED', message: 'User cancelled' });

    await expect(purchasePromise).rejects.toMatchObject({ code: 'E_USER_CANCELLED' });
  });

  it('ignores purchaseUpdatedListener events for a different productId', async () => {
    let updateCallback;
    RNIap.purchaseUpdatedListener.mockImplementation((cb) => {
      updateCallback = cb;
      return { remove: jest.fn() };
    });
    RNIap.purchaseErrorListener.mockImplementation(() => ({ remove: jest.fn() }));

    await AppleIAPService.initialize();

    const purchasePromise = AppleIAPService.purchase('com.mitoslearning.app.neet2027');
    updateCallback({ productId: 'com.mitoslearning.app.neet2028', transactionId: 'unrelated' });

    let settled = false;
    purchasePromise.then(() => { settled = true; });
    await new Promise((r) => setTimeout(r, 10));
    expect(settled).toBe(false);

    // Clean up the still-pending promise so Jest doesn't warn
    updateCallback({ productId: 'com.mitoslearning.app.neet2027', transactionId: 'txn_final' });
    await purchasePromise;
  });
});
