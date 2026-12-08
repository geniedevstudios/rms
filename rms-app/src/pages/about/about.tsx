import { useState } from "react";
import { mediaSlot, siteContent } from "../../content/content";
import { aboutFilmCopy } from "../../shared/about-film-copy";
import "../../components/editorial/editorial.styles.css";
import "./about.styles.css";
import { useDialogs } from "../../components/dialogs/dialogs.context";
import { ArrowRight, Play } from "lucide-react";
import { AtelierVideo, FilmLines } from "../../components/atelier-video/atelier-video";
import { Link } from "../../routing/link";
import { StudioMap } from "./studio-map";
import { optimizedImage } from "../../shared/media-url.mjs";
import { GalleryVideo } from "./gallery-video";
export function About() {
  const { openDialog } = useDialogs();
  const onFilm = () => openDialog({ type: "film", place: "about" });
  const [atStudio, setAtStudio] = useState(false);
  const film = aboutFilmCopy(siteContent.films?.about);
  const gallery = (siteContent.aboutGallery ?? []).filter((photo) => photo.src);
  return (
    <>
      <section className="about-hero">
        <div>
          <span className="eyebrow">OUR STORY</span>
          <h1>
            A considered
            <br />
            <em>way to dress.</em>
          </h1>
          <p>
            Rivermindstyle is an Accra-based fashion house rooted in a considered
            approach to dressing. Our collections explore the relationship
            between clothing, personal style and the way women move through life.
          </p>
        </div>
        <img
          src={mediaSlot("about-hero").src}
          alt={mediaSlot("about-hero").alt}
        />
      </section>
      <section className="manifesto">
        <span className="eyebrow">OUR APPROACH</span>
        <h2>
          Softness
          <br />
          <em>with structure.</em>
        </h2>
        <p className="manifesto-body">
          We create distinctive womenswear defined by clean silhouettes,
          thoughtful construction and considered details. Our designs bring
          together form, texture and shape to create pieces that feel both
          expressive and enduring.
        </p>
      </section>
      <section className="film-section about-film">
        <div className="film-intro">
          <span className="eyebrow">{film.eyebrow}</span>
          <h2>
            <FilmLines text={film.title} />
          </h2>
          <p>
            {film.description.split("\n").map((line, index) => (
              <span key={index}>
                {index > 0 && <br />}
                {line}
              </span>
            ))}
          </p>
          {film.buttonLabel.trim() && (
            <button className="text-link" onClick={onFilm}>
              <Play size={14} /> {film.buttonLabel}
            </button>
          )}
          {film.note.trim() && <span className="film-note">{film.note}</span>}
        </div>
        <AtelierVideo
          filmId="about-film"
          posterId="about-poster"
          openFilm={onFilm}
          caption={film.caption}
        />
      </section>
      <section className="manifesto">
        <span className="eyebrow">OUR PHILOSOPHY</span>
        <h2>
          Style
          <br />
          <em>in motion.</em>
        </h2>
        <p className="manifesto-body">
          Inspired by the nature of a river, our philosophy is centred on
          movement, evolution and the beauty of becoming. We believe in a
          style that is intentional, adaptable and distinctly personal.
        </p>
      </section>
      {gallery.length > 0 && (
        <section className="about-gallery" aria-labelledby="about-gallery-title">
          <div className="about-gallery-intro">
            <span className="eyebrow">THE GALLERY</span>
            <h2 id="about-gallery-title">
              Moments
              <br />
              <em>from our world.</em>
            </h2>
          </div>
          {/* A grid on larger screens; a swipeable row on phones. */}
          <div className="about-gallery-grid" tabIndex={0} aria-label="Gallery">
            {gallery.map((photo) => (
              <figure key={photo.id}>
                {photo.type === "video" ? (
                  <GalleryVideo src={photo.src} label={photo.alt} />
                ) : (
                <img
                  src={optimizedImage(photo.src, 900)}
                  srcSet={[480, 900, 1400].map((width) => `${optimizedImage(photo.src, width)} ${width}w`).join(", ")}
                  sizes="(max-width: 760px) 80vw, 33vw"
                  alt={photo.alt}
                  loading="lazy"
                  decoding="async"
                />
                )}
              </figure>
            ))}
          </div>
        </section>
      )}
      <section className="founder">
        <img
          src={mediaSlot("founder").src}
          alt={mediaSlot("founder").alt.replace(
            /\bMirriam Elsa(?: Kurankyi)?\b/i,
            "Mimi Elsa",
          )}
        />
        <div className="founder-story">
          <span className="eyebrow">THE FOUNDER</span>
          <h2>Mimi Elsa</h2>
          <p>
            Elsa founded Rivermindstyle in October 2021 with an appreciation
            for thoughtful design. Her approach to womenswear leaves room for
            each wearer to express her own style.
          </p>
        </div>
      </section>
      <section className="manifesto studio-break">
        <span className="eyebrow">BY APPOINTMENT</span>
        <h2>
          Visit the
          <br />
          <em>Accra studio.</em>
        </h2>
        <p className="manifesto-body">
          You’ll find us on Vanilla Street in Adenta. Visits are by appointment,
          Monday–Saturday from 10 am to 6 pm.
        </p>
      </section>
      <section className="studio-locator" aria-label="Studio location">
        <div className="studio-panel">
          <h2>Our studio</h2>
          <p className="studio-count">1 studio in Adenta</p>
          <div
            className={atStudio ? "studio-card is-open" : "studio-card"}
            role="button"
            tabIndex={0}
            onClick={(event) => {
              if ((event.target as HTMLElement).closest("a")) return;
              setAtStudio(true);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                setAtStudio(true);
              }
            }}
          >
            <h3>RIVERMINDSTYLE</h3>
            <p className="eyebrow">By appointment</p>
            <address>
              Vanilla Street
              <br />
              Adenta, Accra, Ghana
            </address>
            <div className="studio-hours">
              <span className="eyebrow">Hours</span>
              <p>Monday–Saturday, 10 am–6 pm</p>
              <p>A visit is arranged ahead.</p>
            </div>
            <Link to="/custom" className="text-link">
              Book an appointment <ArrowRight size={15} />
            </Link>
          </div>
        </div>
        <div className="studio-map-frame">
          <button type="button" className="studio-reset" onClick={() => setAtStudio(false)}>
            Studio locator
          </button>
          <StudioMap focused={atStudio} onSelect={() => setAtStudio(true)} />
        </div>
      </section>
    </>
  );
}
