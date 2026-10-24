import { publicAssets } from "../lib/public-assets";
import PublicBrandImage from "./components/public-brand-image";
import Link from "next/link";
import "./home.css";

const features = [
  {
    number: "01",
    symbol: "◎",
    title: "Avaliação técnica",
    description:
      "Regista e acompanha competências individuais com critérios estruturados e objetivos.",
    href: "/avaliacoes",
    action: "Explorar avaliações",
  },
  {
    number: "02",
    symbol: "↗",
    title: "Evolução dos atletas",
    description:
      "Consulta o percurso de cada jogador, compara avaliações e identifica oportunidades de melhoria.",
    href: "/historico-atletas",
    action: "Ver evolução",
  },
  {
    number: "03",
    symbol: "▦",
    title: "Gestão desportiva",
    description:
      "Organiza equipas, escalões e épocas desportivas num único espaço de trabalho.",
    href: "/dashboard",
    action: "Aceder ao dashboard",
  },
];
export default function Home() {
  return (
    <div className="club-home">
      <section className="home-hero" aria-labelledby="home-title">
        <div className="home-hero-content">
          <div className="home-kicker">
            <span className="home-kicker-dot" /> SOCIEDADE RECREATIVA ATALAIENSE
            · ESCOLA DE FUTEBOL
          </div>
          <h1 id="home-title">
            Formar atletas.
            <br />
            <span>Acompanhar cada evolução.</span>
          </h1>
          <p>
            Uma plataforma desportiva dedicada ao desenvolvimento dos nossos
            jogadores. Da avaliação técnica ao acompanhamento individual, tudo
            num só lugar.
          </p>
          <div className="home-actions">
            <Link className="home-primary" href="/area-reservada">
              Entrar na área reservada <span aria-hidden="true">↗</span>
            </Link>
            <Link className="home-secondary" href="#plataforma">
              Conhecer a plataforma <span aria-hidden="true">↓</span>
            </Link>
          </div>
          <div className="home-hero-note">
            <span className="home-note-line" />
            <span>Uma visão completa do percurso de cada atleta.</span>
          </div>
        </div>
        <div className="home-hero-visual" aria-hidden="true">
          <div className="home-field">
            <div className="home-field-middle" />
            <div className="home-field-center" />
            <div className="home-field-box top" />
            <div className="home-field-box bottom" />
            <span className="home-field-player player-one" />
            <span className="home-field-player player-two" />
            <span className="home-field-player player-three" />
            <span className="home-field-player player-four" />
            <span className="home-field-player player-five" />
            <span className="home-field-ball">⚽</span>
          </div>
          <div className="home-visual-label">
            <span className="home-visual-dot" /> FORMAÇÃO · EVOLUÇÃO · FUTURO
          </div>
        </div>
      </section>
      <section className="home-intro" id="plataforma">
        <div>
          <div className="eyebrow">A NOSSA PLATAFORMA</div>
          <h2>O talento cresce com acompanhamento.</h2>
        </div>
        <p>
          Uma ferramenta para apoiar a equipa técnica na organização do trabalho
          e no desenvolvimento desportivo de cada atleta, época após época.
        </p>
      </section>
      <section
        className="home-features"
        aria-label="Funcionalidades da plataforma"
      >
        {features.map((f) => (
          <Link className="home-feature" key={f.number} href={f.href}>
            <div className="home-feature-top">
              <span className="home-feature-symbol" aria-hidden="true">
                {f.symbol}
              </span>
              <span className="home-feature-number">{f.number}</span>
            </div>
            <h3>{f.title}</h3>
            <p>{f.description}</p>
            <span className="home-feature-link">
              {f.action}
              <span aria-hidden="true">↗</span>
            </span>
          </Link>
        ))}
      </section>
      <section className="home-purpose">
        <div className="home-purpose-graphic" aria-hidden="true">
          <PublicBrandImage
            src={publicAssets.logo}
            fallback="/logo-sra.svg"
            alt="Emblema oficial da Escola de Futebol da Sociedade Recreativa Atalaiense"
            width={160}
            height={160}
            style={{
              borderRadius: "16px",
              objectFit: "contain",
              background: "#fff",
              padding: "8px",
            }}
          />
        </div>
        <div className="home-purpose-copy">
          <div className="eyebrow">O NOSSO COMPROMISSO</div>
          <h2>Mais do que resultados. Desenvolvimento.</h2>
          <p>
            Cada treino, cada avaliação e cada época fazem parte de um percurso.
            A plataforma ajuda a transformar observações em acompanhamento
            consistente e decisões mais informadas.
          </p>
          <Link href="/area-reservada">
            Aceder à plataforma <span aria-hidden="true">→</span>
          </Link>
        </div>
      </section>
      <section className="home-bottom">
        <div>
          <div className="eyebrow">PARCEIRO</div>
          <h2>Com o apoio de quem acredita na formação.</h2>
          <p>Patrocinador da Escola de Futebol SR Atalaiense.</p>
        </div>
        <div className="home-sponsor">
          {publicAssets.sponsor && (
            <PublicBrandImage
              src={publicAssets.sponsor}
              alt="Logótipo do patrocinador New Game"
              width={90}
              height={90}
            />
          )}
          <div>
            <span>PATROCINADOR</span>
            <strong>NEW GAME</strong>
          </div>
        </div>
      </section>
      <footer className="home-footer">
        <span>
          © {new Date().getFullYear()} Sociedade Recreativa Atalaiense
        </span>
        <span>Escola de Futebol · Plataforma desportiva</span>
      </footer>
    </div>
  );
}
