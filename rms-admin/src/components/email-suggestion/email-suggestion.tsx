import { useEffect, useState, type RefObject } from "react";
import { suggestEmail } from "../../../shared/email-suggest.mjs";
import "./email-suggestion.css";

/** Sets a field's value so React and plain form listeners both see the change. */
function fill(input: HTMLInputElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(new Event("change", { bubbles: true }));
}

/** "Did you mean name@gmail.com?" under an email field. Checks when the field is left or typing pauses. */
export function EmailSuggestion({ inputRef }: { inputRef: RefObject<HTMLInputElement | null> }) {
  const [suggestion, setSuggestion] = useState("");
  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    let timer: number | undefined;
    const check = () => setSuggestion(suggestEmail(input.value));
    const typing = () => {
      window.clearTimeout(timer);
      setSuggestion((current) => (current && suggestEmail(input.value) === current ? current : ""));
      timer = window.setTimeout(check, 900);
    };
    input.addEventListener("blur", check);
    input.addEventListener("input", typing);
    return () => {
      window.clearTimeout(timer);
      input.removeEventListener("blur", check);
      input.removeEventListener("input", typing);
    };
  }, [inputRef]);
  if (!suggestion) return null;
  return (
    <p className="email-suggestion" role="status">
      Did you mean{" "}
      <button
        type="button"
        onClick={() => {
          const input = inputRef.current;
          if (!input) return;
          fill(input, suggestion);
          setSuggestion("");
          input.focus();
        }}
      >
        {suggestion}
      </button>
      ?
    </p>
  );
}
