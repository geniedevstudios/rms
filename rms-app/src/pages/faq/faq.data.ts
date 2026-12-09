/** Questions on the FAQs page, grouped by topic. Add a topic or a question here and it appears in order. */
export const faqTopics: { topic: string; questions: { question: string; answer: string }[] }[] = [
  {
    topic: "Sale",
    questions: [
      {
        question: "Why is there no seasonal sale in my country right now?",
        answer:
          "This could be due to several factors, including demand, stock availability, and warehouse proximity. We recommend signing up to receive our newsletters, where we share updates on upcoming sales in your region.",
      },
      {
        question: "The item I wanted disappeared.",
        answer:
          "If an item disappears from your shopping bag and is no longer visible on our site, it has likely sold out. This often happens during busy periods. Because the item was part of a sale, it is unlikely to be restocked. To stay informed about future releases of the style or restocks, we recommend signing up for email notifications on the product page.",
      },
      {
        question: "Can I receive a price adjustment if an item I recently purchased is now on sale?",
        answer: "At this time, we do not offer price adjustments on previous purchases.",
      },
      {
        question: "Can I return sale items?",
        answer: "No, sale items may not be returned.",
      },
    ],
  },
  {
    topic: "Gift cards",
    questions: [
      {
        question: "How does a gift card work?",
        answer:
          "Choose an amount, tell us who it is for and add a message if you like. We email the gift card with its code, right after payment or on the day you choose, such as a birthday or an anniversary.",
      },
      {
        question: "How do I use a gift card?",
        answer:
          "Enter the code under Gift card at checkout. If your order costs more than the card, you pay the rest with Paystack. If it costs less, the balance stays on the card for next time.",
      },
      {
        question: "Does a gift card expire?",
        answer:
          "Yes. A gift card is valid for 90 days from the day it arrives in the inbox. The date is written in the gift card email, and checkout shows it when you apply the code.",
      },
      {
        question: "How do I check what is left on my card?",
        answer: "Enter the code under Gift card at checkout. It shows how much is left before you pay.",
      },
      {
        question: "The gift card email hasn’t arrived.",
        answer:
          "Check the spam folder first. If it was set for a later day, it arrives on the morning of that day, Ghana time. Otherwise write to hello@rivermindstyle.com with your payment reference and we will send it again.",
      },
    ],
  },
];
