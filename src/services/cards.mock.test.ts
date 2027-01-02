import { describe, expect, it } from "vitest";
import { cardsMockService } from "./cards.mock";
import { liveSubscriptionsService } from "./subscriptions.service";
import { withMockCardLinks } from "./index";

describe("cards mock service", () => {
  it("supports the full order, freeze, reveal, codes, transactions and demo flow", async () => {
    const pricing = await cardsMockService.getPricing();
    expect(pricing.cardIssueMinor).toBeGreaterThan(0);
    expect(pricing.topupFeePercent).toBe("3.8");

    const order = await cardsMockService.createOrder({ amountMinor: pricing.cardIssueMinor });
    expect(order.status).toBe("waiting");
    expect(order.payAmount).toBeTruthy();

    // While open, GET returns the payment fields from creation.
    const open = await cardsMockService.getOrder(order.id);
    expect(open.payAmount).toBe(order.payAmount);
    expect(open.expiresAt).toBe(order.expiresAt);
    expect(open.payAddress).toBe(order.payAddress);

    const paid = await cardsMockService.simulatePayment(order.id);
    expect(paid.status).toBe("completed");
    expect(paid.cardId).toBeTruthy();
    const finished = await cardsMockService.getOrder(order.id);
    expect(finished.status).toBe("completed");
    expect(finished.cardId).toBe(paid.cardId);
    expect(finished.payAmount).toBeNull();
    expect(finished.payAddress).toBeNull();

    const cardId = paid.cardId!;
    const card = await cardsMockService.getCard(cardId);
    expect(card.status).toBe("frozen");
    expect(card.balanceMinor).toBe(pricing.cardIssueMinor);

    const revealed = await cardsMockService.reveal(cardId);
    expect(revealed.number).toBeTruthy();
    expect((await cardsMockService.getCodes(cardId)).length).toBeGreaterThan(0);

    const purchase = await cardsMockService.simulatePurchase(cardId, {
      amountMinor: 500,
      merchant: "Trial Co",
      outcome: "approved",
    });
    expect(purchase.status).toBe("declined"); // frozen in the mock

    const unfrozen = await cardsMockService.unfreeze(cardId);
    expect(unfrozen.status).toBe("active");
    const approved = await cardsMockService.simulatePurchase(cardId, {
      amountMinor: 500,
      merchant: "Trial Co",
      outcome: "approved",
    });
    expect(approved.status).toBe("approved");
    expect((await cardsMockService.listTransactions(cardId)).length).toBeGreaterThan(0);

    const frozenAgain = await cardsMockService.freeze(cardId);
    expect(frozenAgain.status).toBe("frozen");
  });

  it("keeps mock card links in memory without calling the backend", async () => {
    const service = withMockCardLinks({
      list: async () => [
        {
          id: "sub-any",
          name: "Sample",
          amountMinor: 999,
          currency: "USD",
          billingCycle: "monthly",
          nextBillingDate: "2027-01-01",
          isTrial: false,
          status: "active",
          cardId: null,
          createdAt: "2026-12-31T00:00:00Z",
        },
      ],
      create: liveSubscriptionsService.create,
      assignCard: () => {
        throw new Error("should not call backend for a mock card");
      },
    });
    // Use a known mock card id from the in-memory mock state.
    const cards = await cardsMockService.listCards();
    const linked = await service.assignCard("sub-any", cards[0].id);
    expect(linked.cardId).toBe(cards[0].id);
  });
});
