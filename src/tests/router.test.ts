import { DexRouter } from '../router/dexRouter';

describe('DexRouter', () => {
    let router: DexRouter;

    beforeEach(() => {
        router = new DexRouter();
    });

    test('should return a quote with price and fee', async () => {
        const quote = await router.getBestQuote(100);
        expect(quote).toHaveProperty('dex');
        expect(quote).toHaveProperty('price');
        expect(quote).toHaveProperty('fee');
        expect(quote.price).toBeGreaterThan(0);
    });

    test('should execute transaction and return hash', async () => {
        const quote = await router.getBestQuote(100);
        const txHash = await router.executeTransaction(quote);
        expect(txHash).toMatch(/^MOCK_TX_/);
    });
});
