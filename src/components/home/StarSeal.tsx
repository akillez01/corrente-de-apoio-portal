// Estrela de seis pontas (selo de Salomão) com a lua crescente e a águia,
// desenhada em traço para que o GSAP possa "traçar" o símbolo.
// Cada traço leva data-seal-stroke; a cor vem de currentColor.
export function StarSeal({ className, title }: { className?: string; title?: string }) {
  return (
    <svg
      viewBox="0 0 100 100"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
    >
      {title && <title>{title}</title>}
      <path data-seal-stroke strokeWidth="2.2" d="M50 8 L86.4 71 L13.6 71 Z" />
      <path data-seal-stroke strokeWidth="2.2" d="M50 92 L86.4 29 L13.6 29 Z" />
      {/* lua crescente, aberta para cima, sustentando a águia */}
      <path
        data-seal-stroke
        strokeWidth="2"
        d="M37 57 C39 68 61 68 63 57 C58 63 42 63 37 57 Z"
      />
      {/* águia: asas abertas, corpo e cabeça */}
      <path
        data-seal-stroke
        strokeWidth="2"
        d="M50 56 C47 52 43 48 35 46 C40 45 44 46 47 48 M50 56 C53 52 57 48 65 46 C60 45 56 46 53 48 M47 48 C47 44 48 41 50 40 C52 41 53 44 53 48 C52 51 48 51 47 48"
      />
      <circle data-seal-stroke strokeWidth="1.8" cx="50" cy="37" r="2.6" />
    </svg>
  );
}
