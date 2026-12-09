import { siteContent } from "../../content/content";
import "./footer.styles.css";
import { useDialogs } from "../dialogs/dialogs.context";
import { Link } from "../../routing/link";
import { CurrencySelect } from "../../features/currency/currency-select";
import { ArrowUp } from "lucide-react";
export function Footer() {
  const { openDialog } = useDialogs();
  return (
    <footer>
      <div className="footer-top">
        <div className="footer-intro">
          <p>
            Considered silhouettes.
            <br />
            An expression of you.
          </p>
          <span className="eyebrow">
            ROOTED IN IDENTITY. OPEN TO THE WORLD.
          </span>
          <div className="footer-currency">
            <span className="eyebrow">CURRENCY</span>
            <CurrencySelect variant="pills" />
          </div>
        </div>
        <div className="footer-col">
          <h3>Explore</h3>
          <Link to="/shop">All pieces</Link>
          <Link to="/shop?edit=new">New arrivals</Link>
          <Link to="/collection">The collection</Link>
          <Link to="/about">Our world</Link>
          {siteContent.giftCards?.enabled && <Link to="/gift-cards">Gift cards</Link>}
        </div>
        <div className="footer-col">
          <h3>Client care</h3>
          <Link to="/contact">Contact us</Link>
          <Link to="/delivery">Delivery & returns</Link>
          <Link to="/faq">FAQs</Link>
          <button type="button" onClick={() => openDialog({ type: "care-guide" })}>
            Care guide
          </button>
          <button type="button" onClick={() => openDialog({ type: "size-guide" })}>
            Size guide
          </button>
        </div>
        <div className="footer-col">
          <h3>Your RMS</h3>
          <Link to="/account">Your account</Link>
          <Link to="/saved">Saved pieces</Link>
          <Link to="/orders">Your orders</Link>
          <Link to="/journal">The journal</Link>
        </div>
        <div className="footer-col">
          <h3>Legal</h3>
          <Link to="/privacy">Privacy</Link>
          <Link to="/terms">Terms</Link>
        </div>
      </div>
      <div className="footer-bottom">
        <Link to="/" className="footer-logo">
          RIVERMINDSTYLE
        </Link>
        <div className="footer-meta">
          <button
            type="button"
            className="footer-copy"
            onClick={() => openDialog({ type: "copyright" })}
          >
            © {new Date().getFullYear()} RIVERMINDSTYLE
          </button>
          <button
            type="button"
            className="text-link back-to-top"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          >
            Back to top <ArrowUp size={14} />
          </button>
          <div>
            <a
              href="https://geniedevstudios.com/services"
              className="curated-pill"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Developer portfolio — curated by"
            >
              <span className="curated-label">Curated by</span>
              <img
                src="/genie-logo.png"
                alt=""
                width={24}
                height={24}
                className="curated-logo"
              />
              <span className="curated-sep">|</span>
              <span className="curated-dev">dev</span>
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
