import type { Locale } from "@/lib/i18n/config";

// Símbolos da doutrina mostrados na página inicial.
// Fontes dos textos (revisar com a equipe antes de ampliar):
// - Estrela, lua e águia, hinário e bailado: santodaime.org (ICEFLU),
//   páginas "A Farda" e "Sobre os hinários".
// - Cruzeiro: o site oficial não descreve o significado; o texto diz só
//   onde ele está (UERJ, Psi-Saber Social).
// - Jagube e Rainha: texto factual (as duas plantas do Daime).
// As fotos são do Wikimedia Commons, com crédito em IMAGE_CREDITS.

export type DoctrineSymbol = {
  id: string;
  name: string;
  text: string;
  image?: { src: string; alt: string; position?: string };
};

const SYMBOLS: Record<Locale, DoctrineSymbol[]> = {
  pt: [
    {
      id: "cruzeiro",
      name: "O Cruzeiro",
      text: "A cruz de dois braços é o símbolo central da doutrina. Fica fincada à entrada do templo e no centro da mesa, onde a corrente se forma.",
      image: {
        src: "/doutrina/cruzeiro-salao.jpg",
        alt: "Salão enfeitado com bandeirinhas, com o Cruzeiro sobre a mesa central",
        position: "center 60%",
      },
    },
    {
      id: "estrela",
      name: "A Estrela",
      text: "A estrela de seis pontas é o símbolo do Rei Salomão. O fardado a recebe no dia do fardamento e a leva no peito.",
      image: {
        src: "/doutrina/estrela.jpg",
        alt: "Estrela de seis pontas em metal dourado, com uma águia ao centro",
        position: "center 45%",
      },
    },
    {
      id: "lua-aguia",
      name: "A Lua e a Águia",
      text: "Na estrela, a lua simboliza a Rainha da Floresta. A águia, a ave que voa mais alto, é símbolo da visão ilimitada e da nobreza.",
    },
    {
      id: "jagube",
      name: "O Jagube",
      text: "O cipó jagube (Banisteriopsis caapi) é uma das duas plantas que formam o Daime. Na foto, o cipó em flor.",
      image: {
        src: "/doutrina/jagube-flor.jpg",
        alt: "Flores rosadas e brancas do cipó jagube",
      },
    },
    {
      id: "rainha",
      name: "A Rainha",
      text: "A folha Rainha (Psychotria viridis) é a outra planta do Daime, unida ao jagube no feitio. Na foto, a planta em flor.",
      image: {
        src: "/doutrina/rainha-flor.jpg",
        alt: "Ramo verde da planta Rainha com pequenas flores brancas",
      },
    },
    {
      id: "hinario",
      name: "O Hinário",
      text: "Os hinários compõem o principal acervo de ensinamentos. No trabalho, o bailado e o canto formam uma síntese unificadora.",
      image: {
        src: "/doutrina/festejo-para.jpg",
        alt: "Festejo noturno: fardados de branco ao redor do Cruzeiro iluminado, sobre uma estrela desenhada no chão",
        position: "center 55%",
      },
    },
  ],
  en: [
    {
      id: "cruzeiro",
      name: "The Cruzeiro",
      text: "The two-armed cross is the central symbol of the doctrine. It stands at the temple entrance and at the centre of the table, where the current forms.",
      image: {
        src: "/doutrina/cruzeiro-salao.jpg",
        alt: "Hall decorated with small flags, with the Cruzeiro on the central table",
        position: "center 60%",
      },
    },
    {
      id: "estrela",
      name: "The Star",
      text: "The six-pointed star is the symbol of King Solomon. Members receive it on the day they join and wear it on the chest.",
      image: {
        src: "/doutrina/estrela.jpg",
        alt: "Six-pointed star in golden metal with an eagle at its centre",
        position: "center 45%",
      },
    },
    {
      id: "lua-aguia",
      name: "The Moon and the Eagle",
      text: "On the star, the moon stands for the Queen of the Forest. The eagle, the bird that flies highest, is a symbol of boundless vision and nobility.",
    },
    {
      id: "jagube",
      name: "The Jagube",
      text: "The jagube vine (Banisteriopsis caapi) is one of the two plants that make the Daime. In the photo, the vine in flower.",
      image: { src: "/doutrina/jagube-flor.jpg", alt: "Pink and white flowers of the jagube vine" },
    },
    {
      id: "rainha",
      name: "The Rainha",
      text: "The Rainha leaf (Psychotria viridis) is the Daime's other plant, joined to the jagube in the feitio. In the photo, the plant in flower.",
      image: { src: "/doutrina/rainha-flor.jpg", alt: "Green stem of the Rainha plant with small white flowers" },
    },
    {
      id: "hinario",
      name: "The Hymnal",
      text: "The hymnals hold the main body of teachings. In the ceremony, dance and song form a unifying whole.",
      image: {
        src: "/doutrina/festejo-para.jpg",
        alt: "Night celebration: people in white around the lit Cruzeiro, over a star drawn on the ground",
        position: "center 55%",
      },
    },
  ],
};

const SECTION: Record<Locale, { title: string; intro: string; credits: string }> = {
  pt: {
    title: "Os símbolos da doutrina",
    intro: "O que a irmandade carrega no peito, no salão e na floresta. Escolha um símbolo para ver.",
    credits: "Fotos dos símbolos",
  },
  en: {
    title: "Symbols of the doctrine",
    intro: "What the brotherhood carries on the chest, in the hall and in the forest. Pick a symbol to see it.",
    credits: "Symbol photos",
  },
};

export const IMAGE_CREDITS = [
  { title: "Daime Encontro", creator: "Aiatee", licence: "CC BY-SA 3.0", page: "https://commons.wikimedia.org/w/index.php?curid=31081699" },
  { title: "Estrela Santo Daime", creator: "Tonelada", licence: "CC BY-SA 3.0", page: "https://commons.wikimedia.org/w/index.php?curid=11018323" },
  { title: "3209-Banisteriopsis caapi-Teplice BZ", creator: "Vojtěch Zavadil", licence: "CC BY-SA 3.0", page: "https://commons.wikimedia.org/w/index.php?curid=9851350" },
  { title: "Psychotria viridis Ruiz & Pav", creator: "A.Benedito", licence: "CC BY-SA 4.0", page: "https://commons.wikimedia.org/w/index.php?curid=73916115" },
  { title: "Festejo do Santo Daime na Amazônia em Marabá - Pará", creator: "Thiagoreis10", licence: "CC BY-SA 4.0", page: "https://commons.wikimedia.org/w/index.php?curid=160173280" },
] as const;

export function getDoctrineSymbols(locale: Locale) {
  return { symbols: SYMBOLS[locale], ...SECTION[locale] };
}
