/** Every feature that needs the network. Offline TTS (Web Speech) is deliberately absent. */
export type OnlineFeature = {
  id: string;
  name: { en: string; pt: string };
  reason: { en: string; pt: string };
  /** Where to go instead while offline; omitted when the reason says it all. */
  alternative?: { to: string; label: { en: string; pt: string } };
};

export const ONLINE_FEATURES = {
  conversas: {
    id: "conversas",
    name: { en: "Conversas", pt: "Conversas" },
    reason: {
      en: "Conversas talks to a live partner and needs internet. Palavras and Rádio work offline.",
      pt: "As Conversas usam um parceiro ao vivo e precisam de internet. Palavras e Rádio funcionam sem ligação.",
    },
    alternative: { to: "/review", label: { en: "Practise Palavras", pt: "Praticar Palavras" } },
  },
  cloudTts: {
    id: "cloudTts",
    name: { en: "Online voice", pt: "Voz online" },
    reason: {
      en: "Online voice needs internet. Falls back to on-device voice when offline.",
      pt: "A voz online precisa de internet. Sem ligação, usa a voz do dispositivo.",
    },
  },
  github: {
    id: "github",
    name: { en: "GitHub", pt: "GitHub" },
    reason: {
      en: "This link opens GitHub and needs internet.",
      pt: "Esta ligação abre o GitHub e precisa de internet.",
    },
  },
} satisfies Record<string, OnlineFeature>;

export type OnlineFeatureId = keyof typeof ONLINE_FEATURES;
