import { Plus } from "lucide-react";
import { faqTopics } from "./faq.data";
import "../legal/legal.styles.css";
import "./faq.styles.css";

export function Faq() {
  return (
    <section className="section legal-page faq-page">
      <div className="page-intro">
        <span className="eyebrow">CLIENT CARE</span>
        <h1>FAQs</h1>
        <p>Answers to the questions we hear most often.</p>
      </div>
      <div className="legal-body">
        {faqTopics.map((group) => (
          <section key={group.topic} aria-labelledby={`faq-${group.topic}`}>
            <h2 id={`faq-${group.topic}`}>{group.topic}</h2>
            {group.questions.map((item) => (
              // Native disclosure: works with a keyboard and screen readers, and stays readable without scripts.
              <details key={item.question} className="faq-item">
                <summary>
                  <span>{item.question}</span>
                  <Plus size={15} aria-hidden="true" />
                </summary>
                <p>{item.answer}</p>
              </details>
            ))}
          </section>
        ))}
        <p className="faq-more">
          Something else? Write to{" "}
          <a href="mailto:hello@rivermindstyle.com">hello@rivermindstyle.com</a> or message us on{" "}
          <a href="https://wa.me/233544248058" target="_blank" rel="noopener noreferrer">WhatsApp</a>.
        </p>
      </div>
    </section>
  );
}
